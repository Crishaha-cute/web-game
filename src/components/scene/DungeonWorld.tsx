import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { DungeonData } from '../../game/types';
import { getDungeonMaterials, isSoftwareGl } from '../../game/textures';
import { runtime } from '../../game/runtimeState';
import { RARITY_CONFIG } from '../../game/items';
import { useGameStore } from '../../game/store';

interface DungeonWorldProps {
  dungeon: DungeonData;
}

const _dummy = new THREE.Object3D();

export function DungeonWorld({ dungeon }: DungeonWorldProps) {
  const { gl } = useThree();
  const exitUnlocked = useGameStore((s) => s.exitUnlocked);
  const materials = useMemo(
    () => getDungeonMaterials(gl.capabilities.getMaxAnisotropy()),
    [gl]
  );

  // Build instanced matrices for floors, ceilings, and interior-facing walls
  const architecture = useMemo(() => {
    const cs = dungeon.cellSize;
    const wh = dungeon.wallHeight;
    const gw = dungeon.gridWidth;
    const gh = dungeon.gridHeight;
    const grid = dungeon.grid;

    const floorMatrices: THREE.Matrix4[] = [];
    const wallMatrices: THREE.Matrix4[] = [];

    const getCell = (x: number, z: number) => {
      if (x < 0 || x >= gw || z < 0 || z >= gh) return 0;
      return grid[z * gw + x];
    };

    for (let z = 0; z < gh; z++) {
      for (let x = 0; x < gw; x++) {
        const val = getCell(x, z);
        if (val !== 0) {
          // Floor & ceiling cell
          _dummy.position.set((x + 0.5) * cs, 0, (z + 0.5) * cs);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          floorMatrices.push(_dummy.matrix.clone());
        } else {
          // Only render solid wall block if adjacent to at least one walkable cell
          const touchesOpen =
            getCell(x + 1, z) !== 0 ||
            getCell(x - 1, z) !== 0 ||
            getCell(x, z + 1) !== 0 ||
            getCell(x, z - 1) !== 0 ||
            getCell(x + 1, z + 1) !== 0 ||
            getCell(x - 1, z - 1) !== 0 ||
            getCell(x + 1, z - 1) !== 0 ||
            getCell(x - 1, z + 1) !== 0;

          if (touchesOpen) {
            _dummy.position.set((x + 0.5) * cs, wh * 0.5, (z + 0.5) * cs);
            _dummy.rotation.set(0, 0, 0);
            _dummy.scale.set(1, 1, 1);
            _dummy.updateMatrix();
            wallMatrices.push(_dummy.matrix.clone());
          }
        }
      }
    }

    return { floorMatrices, wallMatrices };
  }, [dungeon]);

  const floorRef = useRef<THREE.InstancedMesh>(null);
  const ceilRef = useRef<THREE.InstancedMesh>(null);
  const wallRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    if (floorRef.current) {
      architecture.floorMatrices.forEach((m, i) => floorRef.current!.setMatrixAt(i, m));
      floorRef.current.instanceMatrix.needsUpdate = true;
      floorRef.current.computeBoundingSphere();
    }
    if (ceilRef.current) {
      const offsetM = new THREE.Matrix4().makeTranslation(0, dungeon.wallHeight, 0);
      const tmp = new THREE.Matrix4();
      architecture.floorMatrices.forEach((m, i) => {
        tmp.multiplyMatrices(offsetM, m);
        ceilRef.current!.setMatrixAt(i, tmp);
      });
      ceilRef.current.instanceMatrix.needsUpdate = true;
      ceilRef.current.computeBoundingSphere();
    }
    if (wallRef.current) {
      architecture.wallMatrices.forEach((m, i) => wallRef.current!.setMatrixAt(i, m));
      wallRef.current.instanceMatrix.needsUpdate = true;
      wallRef.current.computeBoundingSphere();
    }
  }, [architecture, dungeon.wallHeight]);

  // Refs for animated props
  const torchFlameRefs = useRef<Array<THREE.Mesh | null>>([]);
  const doorPivotRefs = useRef<Array<THREE.Group | null>>([]);
  const chestLidRefs = useRef<Array<THREE.Group | null>>([]);
  const trapSpikeRefs = useRef<Array<THREE.Group | null>>([]);
  const shrineCrystalRefs = useRef<Array<THREE.Mesh | null>>([]);
  const portalVortexRef = useRef<THREE.Mesh>(null);
  const portalRingRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.getElapsedTime();

    // Animate torch flames
    for (let i = 0; i < dungeon.torches.length; i++) {
      const flame = torchFlameRefs.current[i];
      if (!flame) continue;
      const flick = 0.85 + Math.sin(t * 11 + i * 1.9) * 0.16 + Math.cos(t * 18 + i) * 0.08;
      flame.scale.set(0.95 + Math.sin(t * 14 + i) * 0.08, flick, 0.95);
    }

    // Animate hinged wooden doors
    for (let i = 0; i < runtime.doors.length; i++) {
      const door = runtime.doors[i];
      const target = door.isOpen ? 1 : 0;
      door.openProgress = THREE.MathUtils.damp(door.openProgress, target, 8, dt);
      const pivot = doorPivotRefs.current[i];
      if (pivot) {
        pivot.rotation.y = door.openProgress * (Math.PI * 0.52);
      }
    }

    // Animate treasure chest lids
    for (let i = 0; i < runtime.chests.length; i++) {
      const chest = runtime.chests[i];
      const target = chest.opened ? 1 : 0;
      chest.openProgress = THREE.MathUtils.damp(chest.openProgress, target, 7, dt);
      const lid = chestLidRefs.current[i];
      if (lid) {
        lid.rotation.x = -chest.openProgress * (Math.PI * 0.62);
      }
    }

    // Animate cyclic spike traps & mark active state
    for (let i = 0; i < runtime.traps.length; i++) {
      const trap = runtime.traps[i];
      const cycle = (t + trap.phaseOffset) % 3.6;
      const isUp = cycle > 2.35 && cycle < 3.25;
      const telegraph = cycle > 1.8 && cycle <= 2.35;
      trap.active = isUp;
      const spikes = trapSpikeRefs.current[i];
      if (spikes) {
        const targetY = isUp ? 0.55 : telegraph ? 0.12 : -0.35;
        spikes.position.y = THREE.MathUtils.damp(spikes.position.y, targetY, isUp ? 22 : 10, dt);
      }
    }

    // Animate shrine crystals
    for (let i = 0; i < runtime.shrines.length; i++) {
      const mesh = shrineCrystalRefs.current[i];
      const shrine = runtime.shrines[i];
      if (!mesh) continue;
      mesh.rotation.y = t * (shrine.used ? 0.35 : 1.5);
      mesh.position.y = (shrine.used ? 1.25 : 1.55) + Math.sin(t * 2.5 + i) * 0.12;
      mesh.scale.setScalar(shrine.used ? 0.55 : 1.0);
    }

    // Animate dungeon exit portal
    if (portalVortexRef.current) {
      portalVortexRef.current.rotation.z = t * (exitUnlocked ? 1.4 : 0.25);
    }
    if (portalRingRef.current) {
      portalRingRef.current.rotation.z = -t * 0.65;
    }
  });

  const cs = dungeon.cellSize;
  const wh = dungeon.wallHeight;

  return (
    <group>
      {/* Instanced Dungeon Floors */}
      <instancedMesh
        ref={floorRef}
        args={[undefined, undefined, Math.max(1, architecture.floorMatrices.length)]}
        receiveShadow={!isSoftwareGl}
        material={materials.floor}
        frustumCulled={false}
      >
        <boxGeometry args={[cs, 0.2, cs]} />
      </instancedMesh>

      {/* Instanced Vaulted Ceilings */}
      <instancedMesh
        ref={ceilRef}
        args={[undefined, undefined, Math.max(1, architecture.floorMatrices.length)]}
        material={materials.ceiling}
        frustumCulled={false}
      >
        <boxGeometry args={[cs, 0.25, cs]} />
      </instancedMesh>

      {/* Instanced Stone Brick Walls */}
      <instancedMesh
        ref={wallRef}
        args={[undefined, undefined, Math.max(1, architecture.wallMatrices.length)]}
        castShadow={!isSoftwareGl}
        receiveShadow={!isSoftwareGl}
        material={materials.wall}
        frustumCulled={false}
      >
        <boxGeometry args={[cs, wh, cs]} />
      </instancedMesh>

      {/* Ancient Multi-Part Pillars */}
      {dungeon.pillars.map((p) => (
        <group key={p.id} position={[p.x, 0, p.z]}>
          {/* Base Plinth */}
          <mesh position={[0, 0.22, 0]} material={materials.wall} castShadow={!isSoftwareGl} receiveShadow={!isSoftwareGl}>
            <boxGeometry args={[1.18, 0.44, 1.18]} />
          </mesh>
          {/* Lower Trim */}
          <mesh position={[0, 0.52, 0]} material={materials.iron}>
            <cylinderGeometry args={[0.48, 0.56, 0.18, 8]} />
          </mesh>
          {/* Fluted Carved Shaft */}
          <mesh position={[0, wh * 0.5, 0]} material={materials.pillar} castShadow={!isSoftwareGl} receiveShadow={!isSoftwareGl}>
            <cylinderGeometry args={[0.42, 0.46, wh - 0.9, 8]} />
          </mesh>
          {/* Glowing Runic Band */}
          <mesh position={[0, wh * 0.52, 0]}>
            <cylinderGeometry args={[0.45, 0.45, 0.14, 8]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#38bdf8"
              emissiveIntensity={1.6}
              roughness={0.2}
            />
          </mesh>
          {/* Capital */}
          <mesh position={[0, wh - 0.26, 0]} material={materials.wall}>
            <boxGeometry args={[1.22, 0.42, 1.22]} />
          </mesh>
        </group>
      ))}

      {/* Corridor Stone Arches */}
      {dungeon.arches.map((arch) => (
        <group
          key={arch.id}
          position={[arch.x, 0, arch.z]}
          rotation={[0, arch.orientation === 'ns' ? Math.PI / 2 : 0, 0]}
        >
          <mesh position={[-1.72, wh * 0.46, 0]} material={materials.pillar}>
            <boxGeometry args={[0.56, wh * 0.92, 0.72]} />
          </mesh>
          <mesh position={[1.72, wh * 0.46, 0]} material={materials.pillar}>
            <boxGeometry args={[0.56, wh * 0.92, 0.72]} />
          </mesh>
          <mesh position={[0, wh - 0.48, 0]} material={materials.wall}>
            <boxGeometry args={[4.0, 0.84, 0.8]} />
          </mesh>
          <mesh position={[0, wh - 0.55, 0]} material={materials.iron}>
            <boxGeometry args={[0.62, 0.98, 0.92]} />
          </mesh>
        </group>
      ))}

      {/* Interactive Hinged Wooden Doors */}
      {dungeon.doors.map((door, idx) => (
        <group
          key={door.id}
          position={[door.x, 0, door.z]}
          rotation={[0, door.orientation === 'ns' ? Math.PI / 2 : 0, 0]}
        >
          {/* Stone Doorframe */}
          <mesh position={[-1.72, wh * 0.48, 0]} material={materials.wall}>
            <boxGeometry args={[0.58, wh, 0.7]} />
          </mesh>
          <mesh position={[1.72, wh * 0.48, 0]} material={materials.wall}>
            <boxGeometry args={[0.58, wh, 0.7]} />
          </mesh>
          <mesh position={[0, wh - 0.52, 0]} material={materials.wall}>
            <boxGeometry args={[4.0, 1.04, 0.76]} />
          </mesh>

          {/* Hinged Door Pivot */}
          <group
            ref={(el) => {
              doorPivotRefs.current[idx] = el;
            }}
            position={[-1.42, 0, 0]}
          >
            <mesh position={[1.42, 1.72, 0]} material={materials.wood} castShadow={!isSoftwareGl}>
              <boxGeometry args={[2.84, 3.35, 0.24]} />
            </mesh>
            {/* Iron Cross Braces */}
            <mesh position={[1.42, 2.55, 0]} material={materials.iron}>
              <boxGeometry args={[2.76, 0.16, 0.29]} />
            </mesh>
            <mesh position={[1.42, 0.9, 0]} material={materials.iron}>
              <boxGeometry args={[2.76, 0.16, 0.29]} />
            </mesh>
            {/* Door Handle / Lock Ring */}
            <mesh position={[2.45, 1.55, 0.18]} material={door.locked ? materials.gold : materials.iron}>
              <torusGeometry args={[0.14, 0.035, 8, 16]} />
            </mesh>
            <mesh position={[2.45, 1.55, -0.18]} material={door.locked ? materials.gold : materials.iron}>
              <torusGeometry args={[0.14, 0.035, 8, 16]} />
            </mesh>
            {/* Glowing Lock Rune if Locked */}
            {door.locked && (
              <mesh position={[1.42, 1.75, 0]}>
                <boxGeometry args={[0.38, 0.48, 0.34]} />
                <meshStandardMaterial
                  color="#fbbf24"
                  emissive="#f59e0b"
                  emissiveIntensity={1.8}
                  metalness={0.8}
                  roughness={0.2}
                />
              </mesh>
            )}
          </group>
        </group>
      ))}

      {/* Wall Torches */}
      {dungeon.torches.map((torch, idx) => {
        const rotY =
          torch.wallDir === 'n'
            ? 0
            : torch.wallDir === 's'
              ? Math.PI
              : torch.wallDir === 'w'
                ? Math.PI / 2
                : -Math.PI / 2;
        return (
          <group key={torch.id} position={[torch.x, torch.y, torch.z]} rotation={[0, rotY, 0]}>
            {/* Wall Mount Plate */}
            <mesh position={[0, 0, -0.14]} material={materials.iron}>
              <boxGeometry args={[0.2, 0.42, 0.08]} />
            </mesh>
            {/* Angled Torch Shaft */}
            <mesh position={[0, 0.12, 0.1]} rotation={[0.42, 0, 0]} material={materials.wood}>
              <cylinderGeometry args={[0.045, 0.035, 0.56, 6]} />
            </mesh>
            {/* Iron Basket */}
            <mesh position={[0, 0.36, 0.21]} material={materials.iron}>
              <cylinderGeometry args={[0.11, 0.06, 0.16, 6]} />
            </mesh>
            {/* Animated Flame Cone */}
            <mesh
              ref={(el) => {
                torchFlameRefs.current[idx] = el;
              }}
              position={[0, 0.56, 0.22]}
            >
              <coneGeometry args={[0.11, 0.36, 6]} />
              <meshBasicMaterial color={torch.color} />
            </mesh>
          </group>
        );
      })}

      {/* Glowing Arcane Crystal Clusters */}
      {dungeon.crystals.map((c) => (
        <group key={c.id} position={[c.x, 0.08, c.z]} rotation={[0, c.rotY, 0]} scale={c.scale}>
          {/* Stone Bed */}
          <mesh position={[0, 0.1, 0]} material={materials.wall}>
            <dodecahedronGeometry args={[0.48, 0]} />
          </mesh>
          {/* Main Spire */}
          <mesh position={[0, 0.72, 0]} rotation={[0.08, 0.3, -0.06]}>
            <octahedronGeometry args={[0.32, 0]} />
            <meshStandardMaterial
              color={c.color}
              emissive={c.color}
              emissiveIntensity={1.5}
              roughness={0.14}
              metalness={0.25}
            />
          </mesh>
          {/* Secondary Angled Shards */}
          <mesh position={[0.28, 0.46, 0.12]} rotation={[0.25, 0.5, -0.45]}>
            <octahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial
              color={c.color}
              emissive={c.color}
              emissiveIntensity={1.2}
              roughness={0.18}
              metalness={0.2}
            />
          </mesh>
          <mesh position={[-0.24, 0.42, -0.14]} rotation={[-0.3, -0.4, 0.4]}>
            <octahedronGeometry args={[0.18, 0]} />
            <meshStandardMaterial
              color={c.color}
              emissive={c.color}
              emissiveIntensity={1.2}
              roughness={0.18}
              metalness={0.2}
            />
          </mesh>
        </group>
      ))}

      {/* Interactive Treasure Chests */}
      {dungeon.chests.map((chest, idx) => {
        const rarityGlow = RARITY_CONFIG[chest.rarity].glow;
        return (
          <group key={chest.id} position={[chest.x, 0.1, chest.z]} rotation={[0, chest.rotY, 0]}>
            {/* Chest Lower Box */}
            <mesh position={[0, 0.34, 0]} material={materials.wood} castShadow={!isSoftwareGl}>
              <boxGeometry args={[1.18, 0.64, 0.76]} />
            </mesh>
            {/* Metallic Straps */}
            <mesh position={[-0.42, 0.34, 0]} material={chest.rarity === 'epic' || chest.rarity === 'legendary' ? materials.gold : materials.iron}>
              <boxGeometry args={[0.1, 0.66, 0.8]} />
            </mesh>
            <mesh position={[0.42, 0.34, 0]} material={chest.rarity === 'epic' || chest.rarity === 'legendary' ? materials.gold : materials.iron}>
              <boxGeometry args={[0.1, 0.66, 0.8]} />
            </mesh>
            {/* Glowing Rarity Gem Clasp */}
            <mesh position={[0, 0.52, 0.4]}>
              <octahedronGeometry args={[0.1, 0]} />
              <meshStandardMaterial
                color={rarityGlow}
                emissive={rarityGlow}
                emissiveIntensity={2.0}
                roughness={0.15}
              />
            </mesh>
            {/* Hinged Lid */}
            <group
              ref={(el) => {
                chestLidRefs.current[idx] = el;
              }}
              position={[0, 0.66, -0.38]}
            >
              <mesh position={[0, 0.14, 0.38]} material={materials.wood}>
                <boxGeometry args={[1.22, 0.28, 0.8]} />
              </mesh>
              <mesh position={[-0.42, 0.14, 0.38]} material={materials.gold}>
                <boxGeometry args={[0.11, 0.31, 0.83]} />
              </mesh>
              <mesh position={[0.42, 0.14, 0.38]} material={materials.gold}>
                <boxGeometry args={[0.11, 0.31, 0.83]} />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* Floor Spike Traps */}
      {dungeon.traps.map((trap, idx) => (
        <group key={trap.id} position={[trap.x, 0.12, trap.z]}>
          {/* Iron Grate Base */}
          <mesh material={materials.trapPlate}>
            <boxGeometry args={[1.8, 0.08, 1.8]} />
          </mesh>
          {/* Warning Rune Rim */}
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.78, 0.88, 4]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.55} />
          </mesh>
          {/* Retracting Steel Spikes */}
          <group
            ref={(el) => {
              trapSpikeRefs.current[idx] = el;
            }}
            position={[0, -0.35, 0]}
          >
            {[
              [-0.48, -0.48],
              [0.48, -0.48],
              [-0.48, 0.48],
              [0.48, 0.48],
              [0, 0],
            ].map(([sx, sz], sIdx) => (
              <mesh key={sIdx} position={[sx, 0, sz]} material={materials.iron}>
                <coneGeometry args={[0.1, 0.72, 5]} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* Arcane Healing Shrines */}
      {dungeon.shrines.map((shrine, idx) => (
        <group key={shrine.id} position={[shrine.x, 0.1, shrine.z]}>
          {/* Octagonal Pedestal */}
          <mesh position={[0, 0.45, 0]} material={materials.pillar}>
            <cylinderGeometry args={[0.82, 1.0, 0.9, 8]} />
          </mesh>
          {/* Glowing Basin Pool */}
          <mesh position={[0, 0.92, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.65, 16]} />
            <meshStandardMaterial
              color="#38bdf8"
              emissive="#0284c7"
              emissiveIntensity={1.6}
              roughness={0.1}
            />
          </mesh>
          {/* Hovering Crystal Core */}
          <mesh
            ref={(el) => {
              shrineCrystalRefs.current[idx] = el;
            }}
            position={[0, 1.55, 0]}
          >
            <octahedronGeometry args={[0.34, 0]} />
            <meshStandardMaterial
              color="#7dd3fc"
              emissive="#38bdf8"
              emissiveIntensity={2.2}
              roughness={0.12}
              metalness={0.3}
            />
          </mesh>
        </group>
      ))}

      {/* Dungeon Exit Portal Gate */}
      <group position={[dungeon.exitPos.x, 0.1, dungeon.exitPos.z]}>
        {/* Stepped Platform */}
        <mesh position={[0, 0.1, 0]} material={materials.wall}>
          <boxGeometry args={[3.4, 0.2, 1.5]} />
        </mesh>
        {/* Left & Right Rune Obelisks */}
        <mesh position={[-1.42, 1.85, 0]} material={materials.pillar}>
          <boxGeometry args={[0.56, 3.5, 0.66]} />
        </mesh>
        <mesh position={[1.42, 1.85, 0]} material={materials.pillar}>
          <boxGeometry args={[0.56, 3.5, 0.66]} />
        </mesh>
        {/* Crown Arch */}
        <mesh position={[0, 3.6, 0]} material={materials.iron}>
          <boxGeometry args={[3.6, 0.48, 0.8]} />
        </mesh>
        {/* Rotating Outer Rune Ring */}
        <mesh ref={portalRingRef} position={[0, 1.85, 0]}>
          <torusGeometry args={[1.15, 0.08, 8, 24]} />
          <meshStandardMaterial
            color={exitUnlocked ? '#38bdf8' : '#ef4444'}
            emissive={exitUnlocked ? '#38bdf8' : '#dc2626'}
            emissiveIntensity={2.0}
            roughness={0.2}
          />
        </mesh>
        {/* Swirling Portal Core */}
        <mesh ref={portalVortexRef} position={[0, 1.85, 0]}>
          <circleGeometry args={[1.08, 20]} />
          <meshStandardMaterial
            color={exitUnlocked ? '#1e1b4b' : '#2c0b14'}
            emissive={exitUnlocked ? '#6366f1' : '#991b1b'}
            emissiveIntensity={exitUnlocked ? 1.8 : 0.8}
            transparent
            opacity={0.86}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}
