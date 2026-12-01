import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { DungeonData } from '../../game/types';
import { getDungeonMaterials } from '../../game/textures';
import { runtime } from '../../game/runtimeState';
import { RARITY_CONFIG } from '../../game/items';
import { useGameStore } from '../../game/store';

interface DungeonWorldProps {
  dungeon: DungeonData;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

// Shared emissive prop materials (created once, zero per-prop allocations)
const RUNE_BAND_MAT = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
const FLAME_MAT = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const CRYSTAL_MAT = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  emissive: '#38bdf8',
  emissiveIntensity: 0.75,
  roughness: 0.16,
  metalness: 0.25,
});
const TRAP_RIM_MAT = new THREE.MeshBasicMaterial({
  color: '#ef4444',
  transparent: true,
  opacity: 0.55,
});
const LOCK_RUNE_MAT = new THREE.MeshBasicMaterial({ color: '#fbbf24' });
const SHRINE_POOL_MAT = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
const SHRINE_CRYSTAL_MAT = new THREE.MeshStandardMaterial({
  color: '#7dd3fc',
  emissive: '#38bdf8',
  emissiveIntensity: 1.8,
  roughness: 0.15,
});

export function DungeonWorld({ dungeon }: DungeonWorldProps) {
  const { gl } = useThree();
  const exitUnlocked = useGameStore((s) => s.exitUnlocked);
  const materials = useMemo(
    () => getDungeonMaterials(gl.capabilities.getMaxAnisotropy()),
    [gl]
  );

  // Build instanced matrices for ALL static dungeon architecture & decorations (slashes ~400 draw calls down to ~14!)
  const instancedData = useMemo(() => {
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
          _dummy.position.set((x + 0.5) * cs, 0, (z + 0.5) * cs);
          _dummy.rotation.set(0, 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          floorMatrices.push(_dummy.matrix.clone());
        } else {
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

    // Pillars (plinth + capital in one batch, shaft in second, glowing rune band in third)
    const pillarCapMatrices: THREE.Matrix4[] = [];
    const pillarShaftMatrices: THREE.Matrix4[] = [];
    const pillarRuneMatrices: THREE.Matrix4[] = [];

    for (const p of dungeon.pillars) {
      // Base plinth
      _dummy.position.set(p.x, 0.22, p.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1.18, 0.44, 1.18);
      _dummy.updateMatrix();
      pillarCapMatrices.push(_dummy.matrix.clone());

      // Capital
      _dummy.position.set(p.x, wh - 0.24, p.z);
      _dummy.scale.set(1.22, 0.42, 1.22);
      _dummy.updateMatrix();
      pillarCapMatrices.push(_dummy.matrix.clone());

      // Fluted shaft
      _dummy.position.set(p.x, wh * 0.5, p.z);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      pillarShaftMatrices.push(_dummy.matrix.clone());

      // Rune band
      _dummy.position.set(p.x, wh * 0.52, p.z);
      _dummy.updateMatrix();
      pillarRuneMatrices.push(_dummy.matrix.clone());
    }

    // Corridor Arches (jambs + lintels combined into wall-stone boxes)
    const archMatrices: THREE.Matrix4[] = [];
    for (const arch of dungeon.arches) {
      const rotY = arch.orientation === 'ns' ? Math.PI / 2 : 0;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);

      const addPart = (lx: number, ly: number, lz: number, sx: number, sy: number, sz: number) => {
        _dummy.position.set(
          arch.x + lx * cosR + lz * sinR,
          ly,
          arch.z - lx * sinR + lz * cosR
        );
        _dummy.rotation.set(0, rotY, 0);
        _dummy.scale.set(sx, sy, sz);
        _dummy.updateMatrix();
        archMatrices.push(_dummy.matrix.clone());
      };

      addPart(-1.72, wh * 0.46, 0, 0.56, wh * 0.92, 0.72);
      addPart(1.72, wh * 0.46, 0, 0.56, wh * 0.92, 0.72);
      addPart(0, wh - 0.48, 0, 4.0, 0.84, 0.8);
    }

    // Wall Torches (wood shaft + iron bracket + animated flames)
    const torchWoodMatrices: THREE.Matrix4[] = [];
    const torchIronMatrices: THREE.Matrix4[] = [];
    const torchFlameBases: Array<{ x: number; y: number; z: number; color: string }> = [];

    for (const torch of dungeon.torches) {
      const rotY =
        torch.wallDir === 'n'
          ? 0
          : torch.wallDir === 's'
            ? Math.PI
            : torch.wallDir === 'w'
              ? Math.PI / 2
              : -Math.PI / 2;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);

      const worldPos = (lx: number, ly: number, lz: number) => ({
        x: torch.x + lx * cosR + lz * sinR,
        y: torch.y + ly,
        z: torch.z - lx * sinR + lz * cosR,
      });

      // Iron wall mount plate
      const pMount = worldPos(0, 0, -0.14);
      _dummy.position.set(pMount.x, pMount.y, pMount.z);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.scale.set(0.2, 0.42, 0.08);
      _dummy.updateMatrix();
      torchIronMatrices.push(_dummy.matrix.clone());

      // Wood shaft
      const pShaft = worldPos(0, 0.14, 0.1);
      _dummy.position.set(pShaft.x, pShaft.y, pShaft.z);
      _dummy.rotation.set(0, rotY, 0);
      _dummy.rotateX(0.42);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      torchWoodMatrices.push(_dummy.matrix.clone());

      // Flame base anchor
      const pFlame = worldPos(0, 0.56, 0.22);
      torchFlameBases.push({ x: pFlame.x, y: pFlame.y, z: pFlame.z, color: torch.color });
    }

    // Glowing Arcane Crystal Clusters (instanced shards with per-instance color!)
    const crystalBaseMatrices: THREE.Matrix4[] = [];
    const crystalShardMatrices: THREE.Matrix4[] = [];
    const crystalShardColors: string[] = [];

    for (const c of dungeon.crystals) {
      _dummy.position.set(c.x, 0.16, c.z);
      _dummy.rotation.set(0, c.rotY, 0);
      _dummy.scale.setScalar(c.scale);
      _dummy.updateMatrix();
      crystalBaseMatrices.push(_dummy.matrix.clone());

      const cosR = Math.cos(c.rotY);
      const sinR = Math.sin(c.rotY);
      const addShard = (
        lx: number,
        ly: number,
        lz: number,
        rx: number,
        ry: number,
        rz: number,
        sc: number
      ) => {
        _dummy.position.set(
          c.x + (lx * cosR + lz * sinR) * c.scale,
          0.08 + ly * c.scale,
          c.z + (-lx * sinR + lz * cosR) * c.scale
        );
        _dummy.rotation.set(rx, c.rotY + ry, rz);
        _dummy.scale.setScalar(sc * c.scale);
        _dummy.updateMatrix();
        crystalShardMatrices.push(_dummy.matrix.clone());
        crystalShardColors.push(c.color);
      };

      addShard(0, 0.72, 0, 0.08, 0.3, -0.06, 1.0);
      addShard(0.28, 0.46, 0.12, 0.25, 0.5, -0.45, 0.62);
      addShard(-0.24, 0.42, -0.14, -0.3, -0.4, 0.4, 0.55);
    }

    return {
      floorMatrices,
      wallMatrices,
      pillarCapMatrices,
      pillarShaftMatrices,
      pillarRuneMatrices,
      archMatrices,
      torchWoodMatrices,
      torchIronMatrices,
      torchFlameBases,
      crystalBaseMatrices,
      crystalShardMatrices,
      crystalShardColors,
    };
  }, [dungeon]);

  const floorRef = useRef<THREE.InstancedMesh>(null);
  const ceilRef = useRef<THREE.InstancedMesh>(null);
  const wallRef = useRef<THREE.InstancedMesh>(null);
  const pillarCapRef = useRef<THREE.InstancedMesh>(null);
  const pillarShaftRef = useRef<THREE.InstancedMesh>(null);
  const pillarRuneRef = useRef<THREE.InstancedMesh>(null);
  const archRef = useRef<THREE.InstancedMesh>(null);
  const torchWoodRef = useRef<THREE.InstancedMesh>(null);
  const torchIronRef = useRef<THREE.InstancedMesh>(null);
  const torchFlameRef = useRef<THREE.InstancedMesh>(null);
  const crystalBaseRef = useRef<THREE.InstancedMesh>(null);
  const crystalShardRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const upload = (mesh: THREE.InstancedMesh | null, mats: THREE.Matrix4[]) => {
      if (!mesh || mats.length === 0) return;
      for (let i = 0; i < mats.length; i++) mesh.setMatrixAt(i, mats[i]);
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };

    upload(floorRef.current, instancedData.floorMatrices);
    upload(wallRef.current, instancedData.wallMatrices);
    upload(pillarCapRef.current, instancedData.pillarCapMatrices);
    upload(pillarShaftRef.current, instancedData.pillarShaftMatrices);
    upload(pillarRuneRef.current, instancedData.pillarRuneMatrices);
    upload(archRef.current, instancedData.archMatrices);
    upload(torchWoodRef.current, instancedData.torchWoodMatrices);
    upload(torchIronRef.current, instancedData.torchIronMatrices);
    upload(crystalBaseRef.current, instancedData.crystalBaseMatrices);

    if (ceilRef.current && instancedData.floorMatrices.length > 0) {
      const offsetM = new THREE.Matrix4().makeTranslation(0, dungeon.wallHeight, 0);
      const tmp = new THREE.Matrix4();
      for (let i = 0; i < instancedData.floorMatrices.length; i++) {
        tmp.multiplyMatrices(offsetM, instancedData.floorMatrices[i]);
        ceilRef.current.setMatrixAt(i, tmp);
      }
      ceilRef.current.instanceMatrix.needsUpdate = true;
      ceilRef.current.computeBoundingSphere();
    }

    if (torchFlameRef.current && instancedData.torchFlameBases.length > 0) {
      for (let i = 0; i < instancedData.torchFlameBases.length; i++) {
        const f = instancedData.torchFlameBases[i];
        _dummy.position.set(f.x, f.y, f.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        torchFlameRef.current.setMatrixAt(i, _dummy.matrix);
        _color.set(f.color);
        torchFlameRef.current.setColorAt(i, _color);
      }
      torchFlameRef.current.instanceMatrix.needsUpdate = true;
      if (torchFlameRef.current.instanceColor) torchFlameRef.current.instanceColor.needsUpdate = true;
    }

    if (crystalShardRef.current && instancedData.crystalShardMatrices.length > 0) {
      for (let i = 0; i < instancedData.crystalShardMatrices.length; i++) {
        crystalShardRef.current.setMatrixAt(i, instancedData.crystalShardMatrices[i]);
        _color.set(instancedData.crystalShardColors[i]);
        crystalShardRef.current.setColorAt(i, _color);
      }
      crystalShardRef.current.instanceMatrix.needsUpdate = true;
      if (crystalShardRef.current.instanceColor) crystalShardRef.current.instanceColor.needsUpdate = true;
      crystalShardRef.current.computeBoundingSphere();
    }
  }, [instancedData, dungeon.wallHeight]);

  // Refs for interactive props
  const doorPivotRefs = useRef<Array<THREE.Group | null>>([]);
  const chestLidRefs = useRef<Array<THREE.Group | null>>([]);
  const trapSpikeRefs = useRef<Array<THREE.Group | null>>([]);
  const shrineCrystalRefs = useRef<Array<THREE.Mesh | null>>([]);
  const portalVortexRef = useRef<THREE.Mesh>(null);
  const portalRingRef = useRef<THREE.Mesh>(null);
  const flameTickRef = useRef(0);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.getElapsedTime();

    // Animate instanced torch flames at ~20Hz (imperceptible difference, 3x fewer GPU matrix uploads!)
    flameTickRef.current += dt;
    if (flameTickRef.current >= 0.05 && torchFlameRef.current && instancedData.torchFlameBases.length > 0) {
      flameTickRef.current = 0;
      const bases = instancedData.torchFlameBases;
      for (let i = 0; i < bases.length; i++) {
        const f = bases[i];
        const flick = 0.85 + Math.sin(t * 11 + i * 1.9) * 0.16;
        _dummy.position.set(f.x, f.y, f.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(0.95 + Math.sin(t * 14 + i) * 0.08, flick, 0.95);
        _dummy.updateMatrix();
        torchFlameRef.current.setMatrixAt(i, _dummy.matrix);
      }
      torchFlameRef.current.instanceMatrix.needsUpdate = true;
    }

    // Animate hinged wooden doors (only damp when moving)
    for (let i = 0; i < runtime.doors.length; i++) {
      const door = runtime.doors[i];
      const target = door.isOpen ? 1 : 0;
      if (Math.abs(door.openProgress - target) > 0.002) {
        door.openProgress = THREE.MathUtils.damp(door.openProgress, target, 8, dt);
        const pivot = doorPivotRefs.current[i];
        if (pivot) pivot.rotation.y = door.openProgress * (Math.PI * 0.52);
      }
    }

    // Animate treasure chest lids (only damp when moving)
    for (let i = 0; i < runtime.chests.length; i++) {
      const chest = runtime.chests[i];
      const target = chest.opened ? 1 : 0;
      if (Math.abs(chest.openProgress - target) > 0.002) {
        chest.openProgress = THREE.MathUtils.damp(chest.openProgress, target, 7, dt);
        const lid = chestLidRefs.current[i];
        if (lid) lid.rotation.x = -chest.openProgress * (Math.PI * 0.62);
      }
    }

    // Animate cyclic spike traps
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
        args={[undefined, undefined, Math.max(1, instancedData.floorMatrices.length)]}
        material={materials.floor}
        frustumCulled={false}
      >
        <boxGeometry args={[cs, 0.2, cs]} />
      </instancedMesh>

      {/* Instanced Vaulted Ceilings */}
      <instancedMesh
        ref={ceilRef}
        args={[undefined, undefined, Math.max(1, instancedData.floorMatrices.length)]}
        material={materials.ceiling}
        frustumCulled={false}
      >
        <boxGeometry args={[cs, 0.25, cs]} />
      </instancedMesh>

      {/* Instanced Stone Brick Walls */}
      <instancedMesh
        ref={wallRef}
        args={[undefined, undefined, Math.max(1, instancedData.wallMatrices.length)]}
        material={materials.wall}
        frustumCulled={false}
      >
        <boxGeometry args={[cs, wh, cs]} />
      </instancedMesh>

      {/* Instanced Ancient Pillars (3 draw calls total instead of 100!) */}
      {instancedData.pillarCapMatrices.length > 0 && (
        <>
          <instancedMesh
            ref={pillarCapRef}
            args={[undefined, undefined, instancedData.pillarCapMatrices.length]}
            material={materials.wall}
            frustumCulled={false}
          >
            <boxGeometry args={[1, 1, 1]} />
          </instancedMesh>
          <instancedMesh
            ref={pillarShaftRef}
            args={[undefined, undefined, instancedData.pillarShaftMatrices.length]}
            material={materials.pillar}
            frustumCulled={false}
          >
            <cylinderGeometry args={[0.42, 0.46, wh - 0.9, 8]} />
          </instancedMesh>
          <instancedMesh
            ref={pillarRuneRef}
            args={[undefined, undefined, instancedData.pillarRuneMatrices.length]}
            material={RUNE_BAND_MAT}
            frustumCulled={false}
          >
            <cylinderGeometry args={[0.45, 0.45, 0.14, 8]} />
          </instancedMesh>
        </>
      )}

      {/* Instanced Corridor Stone Arches (1 draw call total!) */}
      {instancedData.archMatrices.length > 0 && (
        <instancedMesh
          ref={archRef}
          args={[undefined, undefined, instancedData.archMatrices.length]}
          material={materials.wall}
          frustumCulled={false}
        >
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
      )}

      {/* Instanced Wall Torches + Animated Flames (3 draw calls total!) */}
      {instancedData.torchFlameBases.length > 0 && (
        <>
          <instancedMesh
            ref={torchIronRef}
            args={[undefined, undefined, instancedData.torchIronMatrices.length]}
            material={materials.iron}
            frustumCulled={false}
          >
            <boxGeometry args={[1, 1, 1]} />
          </instancedMesh>
          <instancedMesh
            ref={torchWoodRef}
            args={[undefined, undefined, instancedData.torchWoodMatrices.length]}
            material={materials.wood}
            frustumCulled={false}
          >
            <cylinderGeometry args={[0.045, 0.035, 0.56, 5]} />
          </instancedMesh>
          <instancedMesh
            ref={torchFlameRef}
            args={[undefined, undefined, instancedData.torchFlameBases.length]}
            material={FLAME_MAT}
            frustumCulled={false}
          >
            <coneGeometry args={[0.11, 0.36, 5]} />
          </instancedMesh>
        </>
      )}

      {/* Instanced Glowing Crystal Clusters (2 draw calls total!) */}
      {instancedData.crystalBaseMatrices.length > 0 && (
        <>
          <instancedMesh
            ref={crystalBaseRef}
            args={[undefined, undefined, instancedData.crystalBaseMatrices.length]}
            material={materials.wall}
            frustumCulled={false}
          >
            <dodecahedronGeometry args={[0.45, 0]} />
          </instancedMesh>
          <instancedMesh
            ref={crystalShardRef}
            args={[undefined, undefined, instancedData.crystalShardMatrices.length]}
            material={CRYSTAL_MAT}
            frustumCulled={false}
          >
            <octahedronGeometry args={[0.3, 0]} />
          </instancedMesh>
        </>
      )}

      {/* Interactive Hinged Wooden Doors */}
      {dungeon.doors.map((door, idx) => (
        <group
          key={door.id}
          position={[door.x, 0, door.z]}
          rotation={[0, door.orientation === 'ns' ? Math.PI / 2 : 0, 0]}
        >
          <mesh position={[-1.72, wh * 0.48, 0]} material={materials.wall}>
            <boxGeometry args={[0.58, wh, 0.7]} />
          </mesh>
          <mesh position={[1.72, wh * 0.48, 0]} material={materials.wall}>
            <boxGeometry args={[0.58, wh, 0.7]} />
          </mesh>
          <mesh position={[0, wh - 0.52, 0]} material={materials.wall}>
            <boxGeometry args={[4.0, 1.04, 0.76]} />
          </mesh>

          <group
            ref={(el) => {
              doorPivotRefs.current[idx] = el;
            }}
            position={[-1.42, 0, 0]}
          >
            <mesh position={[1.42, 1.72, 0]} material={materials.wood}>
              <boxGeometry args={[2.84, 3.35, 0.24]} />
            </mesh>
            <mesh position={[2.45, 1.55, 0.18]} material={door.locked ? materials.gold : materials.iron}>
              <torusGeometry args={[0.14, 0.035, 6, 12]} />
            </mesh>
            {door.locked && (
              <mesh position={[1.42, 1.75, 0]} material={LOCK_RUNE_MAT}>
                <boxGeometry args={[0.38, 0.48, 0.34]} />
              </mesh>
            )}
          </group>
        </group>
      ))}

      {/* Interactive Treasure Chests */}
      {dungeon.chests.map((chest, idx) => {
        const rarityGlow = RARITY_CONFIG[chest.rarity].glow;
        return (
          <group key={chest.id} position={[chest.x, 0.1, chest.z]} rotation={[0, chest.rotY, 0]}>
            <mesh position={[0, 0.34, 0]} material={materials.wood}>
              <boxGeometry args={[1.18, 0.64, 0.76]} />
            </mesh>
            <mesh position={[0, 0.52, 0.4]}>
              <octahedronGeometry args={[0.1, 0]} />
              <meshBasicMaterial color={rarityGlow} />
            </mesh>
            <group
              ref={(el) => {
                chestLidRefs.current[idx] = el;
              }}
              position={[0, 0.66, -0.38]}
            >
              <mesh position={[0, 0.14, 0.38]} material={materials.wood}>
                <boxGeometry args={[1.22, 0.28, 0.8]} />
              </mesh>
              <mesh position={[0, 0.14, 0.38]} material={materials.gold}>
                <boxGeometry args={[1.24, 0.1, 0.82]} />
              </mesh>
            </group>
          </group>
        );
      })}

      {/* Floor Spike Traps */}
      {dungeon.traps.map((trap, idx) => (
        <group key={trap.id} position={[trap.x, 0.12, trap.z]}>
          <mesh material={materials.trapPlate}>
            <boxGeometry args={[1.8, 0.08, 1.8]} />
          </mesh>
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} material={TRAP_RIM_MAT}>
            <ringGeometry args={[0.78, 0.88, 4]} />
          </mesh>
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
                <coneGeometry args={[0.1, 0.72, 4]} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* Arcane Healing Shrines */}
      {dungeon.shrines.map((shrine, idx) => (
        <group key={shrine.id} position={[shrine.x, 0.1, shrine.z]}>
          <mesh position={[0, 0.45, 0]} material={materials.pillar}>
            <cylinderGeometry args={[0.82, 1.0, 0.9, 8]} />
          </mesh>
          <mesh position={[0, 0.92, 0]} rotation={[-Math.PI / 2, 0, 0]} material={SHRINE_POOL_MAT}>
            <circleGeometry args={[0.65, 12]} />
          </mesh>
          <mesh
            ref={(el) => {
              shrineCrystalRefs.current[idx] = el;
            }}
            position={[0, 1.55, 0]}
            material={SHRINE_CRYSTAL_MAT}
          >
            <octahedronGeometry args={[0.34, 0]} />
          </mesh>
        </group>
      ))}

      {/* Dungeon Exit Portal Gate */}
      <group position={[dungeon.exitPos.x, 0.1, dungeon.exitPos.z]}>
        <mesh position={[0, 0.1, 0]} material={materials.wall}>
          <boxGeometry args={[3.4, 0.2, 1.5]} />
        </mesh>
        <mesh position={[-1.42, 1.85, 0]} material={materials.pillar}>
          <boxGeometry args={[0.56, 3.5, 0.66]} />
        </mesh>
        <mesh position={[1.42, 1.85, 0]} material={materials.pillar}>
          <boxGeometry args={[0.56, 3.5, 0.66]} />
        </mesh>
        <mesh position={[0, 3.6, 0]} material={materials.iron}>
          <boxGeometry args={[3.6, 0.48, 0.8]} />
        </mesh>
        <mesh ref={portalRingRef} position={[0, 1.85, 0]}>
          <torusGeometry args={[1.15, 0.08, 6, 18]} />
          <meshBasicMaterial color={exitUnlocked ? '#38bdf8' : '#ef4444'} />
        </mesh>
        <mesh ref={portalVortexRef} position={[0, 1.85, 0]}>
          <circleGeometry args={[1.08, 16]} />
          <meshBasicMaterial
            color={exitUnlocked ? '#6366f1' : '#991b1b'}
            transparent
            opacity={0.78}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
}
