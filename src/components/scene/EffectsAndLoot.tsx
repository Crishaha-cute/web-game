import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { DungeonData, WorldLoot } from '../../game/types';
import { runtime } from '../../game/runtimeState';
import { RARITY_CONFIG } from '../../game/items';

interface EffectsAndLootProps {
  dungeon: DungeonData;
}

const MAX_PARTICLES = 220;
const MAX_PROJ_SLOTS = 28;
const MAX_WAVE_SLOTS = 6;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function EffectsAndLoot({ dungeon }: EffectsAndLootProps) {
  const [lootItems, setLootItems] = useState<WorldLoot[]>(() =>
    runtime.loot.filter((l) => !l.collected)
  );
  const seenLootVersionRef = useRef(runtime.lootVersion);

  const lootMeshRefs = useRef<Map<string, THREE.Group>>(new Map());
  const particleInstRef = useRef<THREE.InstancedMesh>(null);
  const projMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const waveMeshRefs = useRef<Array<THREE.Mesh | null>>([]);

  useEffect(() => {
    setLootItems(runtime.loot.filter((l) => !l.collected));
    seenLootVersionRef.current = runtime.lootVersion;
  }, [dungeon]);

  const hadParticlesRef = useRef(false);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.getElapsedTime();

    // Sync world loot drops only when added/collected
    if (seenLootVersionRef.current !== runtime.lootVersion) {
      seenLootVersionRef.current = runtime.lootVersion;
      setLootItems(runtime.loot.filter((l) => !l.collected));
    }

    // Animate nearby floating world loot items (cull > 28m behind fog)
    const px = runtime.px;
    const pz = runtime.pz;
    for (const drop of runtime.loot) {
      if (drop.collected) continue;
      const grp = lootMeshRefs.current.get(drop.id);
      if (!grp) continue;
      const dx = drop.x - px;
      const dz = drop.z - pz;
      if (dx * dx + dz * dz > 784) {
        if (grp.visible) grp.visible = false;
        continue;
      }
      if (!grp.visible) grp.visible = true;
      grp.position.set(drop.x, drop.y + Math.sin(t * 3.1 + drop.x) * 0.12, drop.z);
      grp.rotation.y = t * 1.9 + drop.z;
    }

    // Update active projectiles (pooled meshes)
    for (let i = 0; i < MAX_PROJ_SLOTS; i++) {
      const mesh = projMeshRefs.current[i];
      if (!mesh) continue;
      const p = runtime.projectiles[i];
      if (p) {
        mesh.visible = true;
        mesh.position.set(p.x, p.y, p.z);
        mesh.rotation.x = t * 8;
        mesh.rotation.y = t * 6;
        mesh.scale.setScalar(p.radius * 3.8);
        const mat = mesh.material as THREE.MeshStandardMaterial;
        mat.color.set(p.color);
        mat.emissive.set(p.color);
      } else if (mesh.visible) {
        mesh.visible = false;
      }
    }

    // Update expanding Boss ground-slam shockwave rings
    for (let i = 0; i < MAX_WAVE_SLOTS; i++) {
      const mesh = waveMeshRefs.current[i];
      if (!mesh) continue;
      const sw = runtime.shockwaves[i];
      if (sw) {
        mesh.visible = true;
        mesh.position.set(sw.x, 0.18, sw.z);
        mesh.scale.set(sw.radius, sw.radius, 1);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        mat.color.set(sw.color);
        mat.opacity = Math.max(0.1, 1 - sw.radius / sw.maxRadius);
      } else if (mesh.visible) {
        mesh.visible = false;
      }
    }

    // Update pooled combat/loot particle bursts ONLY when particles are active or just finished
    if (particleInstRef.current) {
      const parts = runtime.particles;
      const hasAny = parts.length > 0;
      if (hasAny || hadParticlesRef.current) {
        hadParticlesRef.current = hasAny;
        for (let i = parts.length - 1; i >= 0; i--) {
          const pt = parts[i];
          pt.life -= dt;
          if (pt.life <= 0) {
            parts.splice(i, 1);
            continue;
          }
          pt.vy -= 9.5 * dt;
          pt.x += pt.vx * dt;
          pt.y = Math.max(0.12, pt.y + pt.vy * dt);
          pt.z += pt.vz * dt;
        }

        const count = parts.length;
        particleInstRef.current.count = count;
        for (let i = 0; i < count; i++) {
          const pt = parts[i];
          const s = pt.size * Math.max(0.05, pt.life / pt.maxLife);
          _dummy.position.set(pt.x, pt.y, pt.z);
          _dummy.rotation.set(t * 5 + i, t * 3 + i, 0);
          _dummy.scale.set(s, s, s);
          _dummy.updateMatrix();
          particleInstRef.current.setMatrixAt(i, _dummy.matrix);
          _color.set(pt.color);
          particleInstRef.current.setColorAt(i, _color);
        }
        particleInstRef.current.instanceMatrix.needsUpdate = true;
        if (particleInstRef.current.instanceColor) {
          particleInstRef.current.instanceColor.needsUpdate = true;
        }
      }
    }
  });

  return (
    <group>
      {/* Collectible 3D World Loot & Coins */}
      {lootItems.map((drop) => {
        if (drop.kind === 'coin') {
          return (
            <group
              key={drop.id}
              ref={(el) => {
                if (el) lootMeshRefs.current.set(drop.id, el);
                else lootMeshRefs.current.delete(drop.id);
              }}
              position={[drop.x, drop.y, drop.z]}
            >
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.2, 0.2, 0.06, 12]} />
                <meshStandardMaterial
                  color="#fbbf24"
                  emissive="#b45309"
                  emissiveIntensity={0.65}
                  metalness={0.95}
                  roughness={0.2}
                />
              </mesh>
            </group>
          );
        }

        const item = drop.item!;
        const rConf = RARITY_CONFIG[item.rarity];
        const isHighRarity =
          item.rarity === 'rare' || item.rarity === 'epic' || item.rarity === 'legendary';

        return (
          <group
            key={drop.id}
            ref={(el) => {
              if (el) lootMeshRefs.current.set(drop.id, el);
              else lootMeshRefs.current.delete(drop.id);
            }}
            position={[drop.x, drop.y, drop.z]}
          >
            {/* Glowing Vertical Loot Beam for Rare / Epic / Legendary items */}
            {isHighRarity && (
              <mesh position={[0, 1.15, 0]}>
                <cylinderGeometry args={[0.04, 0.22, 2.5, 8, 1, true]} />
                <meshBasicMaterial
                  color={rConf.glow}
                  transparent
                  opacity={item.rarity === 'legendary' ? 0.42 : 0.26}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>
            )}

            {/* Item Archetype 3D Silhouette */}
            {item.category === 'consumable' && (
              <group>
                <mesh position={[0, 0, 0]}>
                  <sphereGeometry args={[0.19, 10, 10]} />
                  <meshStandardMaterial
                    color="#ef4444"
                    emissive="#dc2626"
                    emissiveIntensity={1.5}
                    roughness={0.18}
                  />
                </mesh>
                <mesh position={[0, 0.22, 0]}>
                  <cylinderGeometry args={[0.06, 0.08, 0.14, 8]} />
                  <meshStandardMaterial color="#e2e8f0" roughness={0.3} />
                </mesh>
              </group>
            )}

            {item.category === 'key' && (
              <group>
                <mesh position={[0, 0.14, 0]}>
                  <torusGeometry args={[0.13, 0.035, 8, 16]} />
                  <meshStandardMaterial
                    color="#fbbf24"
                    emissive="#f59e0b"
                    emissiveIntensity={1.8}
                    metalness={0.94}
                    roughness={0.18}
                  />
                </mesh>
                <mesh position={[0, -0.08, 0]}>
                  <cylinderGeometry args={[0.03, 0.03, 0.34, 6]} />
                  <meshStandardMaterial color="#fbbf24" metalness={0.94} roughness={0.2} />
                </mesh>
                <mesh position={[0.07, -0.2, 0]}>
                  <boxGeometry args={[0.12, 0.06, 0.03]} />
                  <meshStandardMaterial color="#fbbf24" metalness={0.94} roughness={0.2} />
                </mesh>
              </group>
            )}

            {item.category === 'weapon' && (
              <group rotation={[0, 0, 0.45]}>
                <mesh position={[0, 0.12, 0]}>
                  <boxGeometry args={[0.09, 0.62, 0.03]} />
                  <meshStandardMaterial
                    color={item.color}
                    emissive={rConf.glow}
                    emissiveIntensity={isHighRarity ? 0.9 : 0.25}
                    metalness={0.92}
                    roughness={0.2}
                  />
                </mesh>
                <mesh position={[0, -0.2, 0]}>
                  <boxGeometry args={[0.26, 0.05, 0.06]} />
                  <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.3} />
                </mesh>
                <mesh position={[0, -0.32, 0]}>
                  <cylinderGeometry args={[0.03, 0.03, 0.2, 6]} />
                  <meshStandardMaterial color="#3b2618" roughness={0.85} />
                </mesh>
              </group>
            )}

            {item.category === 'armor' && (
              <group>
                <mesh>
                  <boxGeometry args={[0.38, 0.44, 0.22]} />
                  <meshStandardMaterial
                    color={item.color}
                    emissive={rConf.glow}
                    emissiveIntensity={isHighRarity ? 0.7 : 0.2}
                    metalness={0.82}
                    roughness={0.32}
                  />
                </mesh>
                <mesh position={[0, 0.06, 0.12]}>
                  <octahedronGeometry args={[0.08, 0]} />
                  <meshStandardMaterial color={rConf.glow} emissive={rConf.glow} emissiveIntensity={1.8} />
                </mesh>
              </group>
            )}

            {item.category === 'artifact' && (
              <group>
                <mesh>
                  <octahedronGeometry args={[0.2, 0]} />
                  <meshStandardMaterial
                    color={rConf.glow}
                    emissive={rConf.glow}
                    emissiveIntensity={1.9}
                    roughness={0.14}
                    metalness={0.35}
                  />
                </mesh>
                <mesh rotation={[Math.PI / 3, 0, 0]}>
                  <torusGeometry args={[0.28, 0.025, 6, 18]} />
                  <meshStandardMaterial color="#fbbf24" metalness={0.92} roughness={0.2} />
                </mesh>
              </group>
            )}
          </group>
        );
      })}

      {/* Pooled Magic Projectiles */}
      {Array.from({ length: MAX_PROJ_SLOTS }, (_, idx) => (
        <mesh
          key={`proj_${idx}`}
          ref={(el) => {
            projMeshRefs.current[idx] = el;
          }}
          visible={false}
        >
          <octahedronGeometry args={[0.26, 1]} />
          <meshStandardMaterial
            color="#c084fc"
            emissive="#a855f7"
            emissiveIntensity={2.5}
            roughness={0.15}
          />
        </mesh>
      ))}

      {/* Pooled Expanding Boss Ground-Slam Shockwave Rings */}
      {Array.from({ length: MAX_WAVE_SLOTS }, (_, idx) => (
        <mesh
          key={`wave_${idx}`}
          ref={(el) => {
            waveMeshRefs.current[idx] = el;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.84, 1.0, 32]} />
          <meshBasicMaterial
            color="#f43f5e"
            transparent
            opacity={0.8}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}

      {/* Instanced Particle Bursts */}
      <instancedMesh
        ref={particleInstRef}
        args={[undefined, undefined, MAX_PARTICLES]}
        frustumCulled={false}
      >
        <octahedronGeometry args={[1, 0]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
