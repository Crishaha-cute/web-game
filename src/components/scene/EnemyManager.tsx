import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { DungeonData, EnemyEntity } from '../../game/types';
import { runtime, spawnParticles } from '../../game/runtimeState';
import { useGameStore } from '../../game/store';
import {
  getNextPathTarget,
  hasLineOfSight,
  resolveCircleDungeonCollision,
} from '../../game/dungeonGenerator';
import { audio } from '../../game/audio';
import { createHealthPotion, generateProceduralItem } from '../../game/items';
import { isSoftwareGl } from '../../game/textures';

interface EnemyManagerProps {
  dungeon: DungeonData;
}

const _projVec = new THREE.Vector3();

// Composite 3D models per enemy archetype (3-12 distinct PBR parts, bottom-center pivot)
function EnemyVisualMesh({
  enemy,
  groupRef,
  hpBarRef,
  windupRingRef,
}: {
  enemy: EnemyEntity;
  groupRef: (el: THREE.Group | null) => void;
  hpBarRef: (el: THREE.Mesh | null) => void;
  windupRingRef: (el: THREE.Mesh | null) => void;
}) {
  return (
    <group ref={groupRef} position={[enemy.x, 0, enemy.z]}>
      {/* Ground Contact Shadow Disc */}
      <mesh position={[0, 0.11, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[enemy.radius * 0.95, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.45} depthWrite={false} />
      </mesh>

      {/* Windup Telegraph Ground Ring */}
      <mesh
        ref={windupRingRef}
        position={[0, 0.13, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[enemy.radius * 0.85, enemy.radius * 1.32, 20]} />
        <meshBasicMaterial color="#f43f5e" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>

      {enemy.kind === 'slime' && (
        <group>
          {/* Outer Gel Body */}
          <mesh position={[0, 0.52, 0]} castShadow={!isSoftwareGl}>
            <dodecahedronGeometry args={[0.62, 1]} />
            <meshPhysicalMaterial
              color="#10b981"
              emissive="#065f46"
              emissiveIntensity={0.65}
              roughness={0.18}
              metalness={0.05}
              transparent
              opacity={0.78}
            />
          </mesh>
          {/* Inner Nucleus Core */}
          <mesh position={[0, 0.5, 0]}>
            <octahedronGeometry args={[0.26, 0]} />
            <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={1.6} />
          </mesh>
          {/* Glowing Eyes */}
          <mesh position={[-0.2, 0.62, 0.48]}>
            <sphereGeometry args={[0.075, 8, 8]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
          <mesh position={[0.2, 0.62, 0.48]}>
            <sphereGeometry args={[0.075, 8, 8]} />
            <meshBasicMaterial color="#fef08a" />
          </mesh>
        </group>
      )}

      {enemy.kind === 'skeleton' && (
        <group>
          {/* Legs */}
          <mesh position={[-0.14, 0.45, 0]}>
            <cylinderGeometry args={[0.05, 0.045, 0.85, 6]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.78} />
          </mesh>
          <mesh position={[0.14, 0.45, 0]}>
            <cylinderGeometry args={[0.05, 0.045, 0.85, 6]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.78} />
          </mesh>
          {/* Ribcage Torso */}
          <mesh position={[0, 1.15, 0]} castShadow={!isSoftwareGl}>
            <boxGeometry args={[0.46, 0.56, 0.24]} />
            <meshStandardMaterial color="#d6d3d1" roughness={0.72} />
          </mesh>
          {/* Iron Pauldrons */}
          <mesh position={[-0.32, 1.36, 0]}>
            <sphereGeometry args={[0.14, 8, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.35} />
          </mesh>
          <mesh position={[0.32, 1.36, 0]}>
            <sphereGeometry args={[0.14, 8, 8]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.35} />
          </mesh>
          {/* Skull */}
          <mesh position={[0, 1.66, 0]}>
            <boxGeometry args={[0.32, 0.34, 0.32]} />
            <meshStandardMaterial color="#e7e5e4" roughness={0.7} />
          </mesh>
          {/* Glowing Azure Eye Sockets */}
          <mesh position={[-0.08, 1.68, 0.165]}>
            <boxGeometry args={[0.07, 0.06, 0.02]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          <mesh position={[0.08, 1.68, 0.165]}>
            <boxGeometry args={[0.07, 0.06, 0.02]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          {/* Rusted Blade */}
          <mesh position={[0.42, 1.18, 0.36]} rotation={[0.55, 0, -0.15]}>
            <boxGeometry args={[0.06, 0.92, 0.03]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.3} />
          </mesh>
          {/* Round Buckler */}
          <mesh position={[-0.38, 1.12, 0.26]} rotation={[0, 0.4, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.06, 10]} />
            <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.45} />
          </mesh>
        </group>
      )}

      {enemy.kind === 'goblin' && (
        <group>
          {/* Hunched Legs */}
          <mesh position={[-0.14, 0.3, 0]}>
            <boxGeometry args={[0.14, 0.52, 0.18]} />
            <meshStandardMaterial color="#2f4f3e" roughness={0.82} />
          </mesh>
          <mesh position={[0.14, 0.3, 0]}>
            <boxGeometry args={[0.14, 0.52, 0.18]} />
            <meshStandardMaterial color="#2f4f3e" roughness={0.82} />
          </mesh>
          {/* Leather Tunic Body */}
          <mesh position={[0, 0.78, 0.05]} rotation={[0.22, 0, 0]} castShadow={!isSoftwareGl}>
            <boxGeometry args={[0.44, 0.52, 0.28]} />
            <meshStandardMaterial color="#4a3728" roughness={0.88} />
          </mesh>
          {/* Goblin Head */}
          <mesh position={[0, 1.18, 0.12]}>
            <dodecahedronGeometry args={[0.22, 0]} />
            <meshStandardMaterial color="#4d7c59" roughness={0.75} />
          </mesh>
          {/* Pointed Ears */}
          <mesh position={[-0.28, 1.22, 0.1]} rotation={[0, 0, 1.1]}>
            <coneGeometry args={[0.06, 0.26, 4]} />
            <meshStandardMaterial color="#4d7c59" roughness={0.75} />
          </mesh>
          <mesh position={[0.28, 1.22, 0.1]} rotation={[0, 0, -1.1]}>
            <coneGeometry args={[0.06, 0.26, 4]} />
            <meshStandardMaterial color="#4d7c59" roughness={0.75} />
          </mesh>
          {/* Amber Eyes */}
          <mesh position={[-0.08, 1.2, 0.31]}>
            <sphereGeometry args={[0.045, 6, 6]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
          <mesh position={[0.08, 1.2, 0.31]}>
            <sphereGeometry args={[0.045, 6, 6]} />
            <meshBasicMaterial color="#fbbf24" />
          </mesh>
          {/* Twin Jagged Daggers */}
          <mesh position={[0.34, 0.82, 0.34]} rotation={[1.0, 0, 0]}>
            <coneGeometry args={[0.05, 0.48, 4]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.22} />
          </mesh>
          <mesh position={[-0.34, 0.82, 0.34]} rotation={[1.0, 0, 0]}>
            <coneGeometry args={[0.05, 0.48, 4]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.22} />
          </mesh>
        </group>
      )}

      {enemy.kind === 'dark_mage' && (
        <group>
          {/* Floating Tattered Robe */}
          <mesh position={[0, 0.96, 0]} castShadow={!isSoftwareGl}>
            <coneGeometry args={[0.48, 1.56, 8]} />
            <meshStandardMaterial color="#1e1b4b" roughness={0.88} metalness={0.12} />
          </mesh>
          {/* Arcane Sash */}
          <mesh position={[0, 1.15, 0]}>
            <cylinderGeometry args={[0.32, 0.38, 0.18, 8]} />
            <meshStandardMaterial color="#4c1d95" roughness={0.65} />
          </mesh>
          {/* Hooded Cowl */}
          <mesh position={[0, 1.82, 0]}>
            <coneGeometry args={[0.28, 0.48, 6]} />
            <meshStandardMaterial color="#171436" roughness={0.9} />
          </mesh>
          {/* Glowing Void Eyes */}
          <mesh position={[-0.08, 1.72, 0.18]}>
            <sphereGeometry args={[0.048, 6, 6]} />
            <meshBasicMaterial color="#d8b4fe" />
          </mesh>
          <mesh position={[0.08, 1.72, 0.18]}>
            <sphereGeometry args={[0.048, 6, 6]} />
            <meshBasicMaterial color="#d8b4fe" />
          </mesh>
          {/* Floating Runic Halo Ring */}
          <mesh position={[0, 1.78, -0.1]} rotation={[0.3, 0, 0]}>
            <torusGeometry args={[0.42, 0.025, 6, 18]} />
            <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={1.8} />
          </mesh>
          {/* Void Staff */}
          <mesh position={[0.44, 1.15, 0.28]}>
            <cylinderGeometry args={[0.032, 0.03, 1.75, 6]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0.44, 2.08, 0.28]}>
            <octahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color="#c084fc" emissive="#a855f7" emissiveIntensity={2.4} />
          </mesh>
        </group>
      )}

      {enemy.kind === 'guardian' && (
        <group>
          {/* Heavy Greaves */}
          <mesh position={[-0.24, 0.52, 0]}>
            <boxGeometry args={[0.28, 1.0, 0.34]} />
            <meshStandardMaterial color="#273042" metalness={0.82} roughness={0.34} />
          </mesh>
          <mesh position={[0.24, 0.52, 0]}>
            <boxGeometry args={[0.28, 1.0, 0.34]} />
            <meshStandardMaterial color="#273042" metalness={0.82} roughness={0.34} />
          </mesh>
          {/* Armored Cuirass */}
          <mesh position={[0, 1.48, 0]} castShadow={!isSoftwareGl}>
            <boxGeometry args={[0.92, 1.02, 0.56]} />
            <meshStandardMaterial color="#1f2937" metalness={0.86} roughness={0.3} />
          </mesh>
          {/* Chest Core Vent */}
          <mesh position={[0, 1.54, 0.29]}>
            <octahedronGeometry args={[0.16, 0]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={2.2} />
          </mesh>
          {/* Massive Pauldrons */}
          <mesh position={[-0.64, 1.86, 0]}>
            <dodecahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.28} />
          </mesh>
          <mesh position={[0.64, 1.86, 0]}>
            <dodecahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.28} />
          </mesh>
          {/* Horned Sentinel Helm */}
          <mesh position={[0, 2.24, 0]}>
            <boxGeometry args={[0.44, 0.48, 0.46]} />
            <meshStandardMaterial color="#1e293b" metalness={0.9} roughness={0.26} />
          </mesh>
          <mesh position={[0, 2.24, 0.24]}>
            <boxGeometry args={[0.3, 0.08, 0.04]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          {/* Halberd */}
          <mesh position={[0.74, 1.45, 0.36]} rotation={[0.25, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 2.5, 6]} />
            <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.35} />
          </mesh>
          <mesh position={[0.74, 2.48, 0.64]}>
            <boxGeometry args={[0.06, 0.68, 0.38]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.18} />
          </mesh>
        </group>
      )}

      {enemy.kind === 'boss' && (
        <group>
          {/* Titanic Armored Legs */}
          <mesh position={[-0.4, 0.72, 0]} castShadow={!isSoftwareGl}>
            <boxGeometry args={[0.42, 1.4, 0.48]} />
            <meshStandardMaterial color="#181c28" metalness={0.84} roughness={0.34} />
          </mesh>
          <mesh position={[0.4, 0.72, 0]} castShadow={!isSoftwareGl}>
            <boxGeometry args={[0.42, 1.4, 0.48]} />
            <meshStandardMaterial color="#181c28" metalness={0.84} roughness={0.34} />
          </mesh>
          {/* Obsidian Breastplate */}
          <mesh position={[0, 2.02, 0]} castShadow={!isSoftwareGl}>
            <boxGeometry args={[1.45, 1.38, 0.82]} />
            <meshStandardMaterial color="#111522" metalness={0.88} roughness={0.28} />
          </mesh>
          {/* Glowing Boss Abyssal Heart Core */}
          <mesh position={[0, 2.08, 0.44]}>
            <octahedronGeometry args={[0.3, 0]} />
            <meshStandardMaterial
              color={enemy.phase === 2 ? '#f43f5e' : '#c084fc'}
              emissive={enemy.phase === 2 ? '#e11d48' : '#a855f7'}
              emissiveIntensity={2.8}
            />
          </mesh>
          {/* Spiked Pauldrons */}
          <mesh position={[-0.96, 2.56, 0]}>
            <dodecahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#272f44" metalness={0.9} roughness={0.25} />
          </mesh>
          <mesh position={[0.96, 2.56, 0]}>
            <dodecahedronGeometry args={[0.42, 0]} />
            <meshStandardMaterial color="#272f44" metalness={0.9} roughness={0.25} />
          </mesh>
          {/* Crowned Sovereign Helm */}
          <mesh position={[0, 3.04, 0]}>
            <boxGeometry args={[0.6, 0.66, 0.62]} />
            <meshStandardMaterial color="#0f1320" metalness={0.9} roughness={0.24} />
          </mesh>
          {/* Twin Crown Horns */}
          <mesh position={[-0.36, 3.48, 0]} rotation={[0, 0, 0.35]}>
            <coneGeometry args={[0.11, 0.64, 5]} />
            <meshStandardMaterial color="#d99b26" metalness={0.92} roughness={0.22} />
          </mesh>
          <mesh position={[0.36, 3.48, 0]} rotation={[0, 0, -0.35]}>
            <coneGeometry args={[0.11, 0.64, 5]} />
            <meshStandardMaterial color="#d99b26" metalness={0.92} roughness={0.22} />
          </mesh>
          {/* Burning Visor Eyes */}
          <mesh position={[0, 3.06, 0.32]}>
            <boxGeometry args={[0.42, 0.1, 0.04]} />
            <meshBasicMaterial color={enemy.phase === 2 ? '#fb7185' : '#c084fc'} />
          </mesh>
          {/* Floating Orbiting Halo */}
          <mesh position={[0, 2.95, -0.22]} rotation={[0.2, 0, 0]}>
            <torusGeometry args={[0.92, 0.05, 8, 24]} />
            <meshStandardMaterial
              color={enemy.phase === 2 ? '#f43f5e' : '#a855f7'}
              emissive={enemy.phase === 2 ? '#f43f5e' : '#a855f7'}
              emissiveIntensity={2.0}
            />
          </mesh>
          {/* Colossal Runic Greatblade */}
          <mesh position={[1.1, 1.95, 0.56]} rotation={[0.45, 0, -0.1]}>
            <boxGeometry args={[0.16, 2.65, 0.08]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.95} roughness={0.16} />
          </mesh>
          <mesh position={[1.1, 2.02, 0.62]} rotation={[0.45, 0, -0.1]}>
            <boxGeometry args={[0.05, 2.2, 0.04]} />
            <meshStandardMaterial
              color={enemy.phase === 2 ? '#f43f5e' : '#c084fc'}
              emissive={enemy.phase === 2 ? '#f43f5e' : '#a855f7'}
              emissiveIntensity={2.4}
            />
          </mesh>
        </group>
      )}

      {/* World-Space Overhead HP Bar (hidden when full HP or for Boss which uses HUD bar) */}
      {!enemy.isBoss && (
        <group position={[0, enemy.height + 0.34, 0]}>
          <mesh ref={hpBarRef} visible={false}>
            <planeGeometry args={[1.0, 0.1]} />
            <meshBasicMaterial color="#ef4444" side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function EnemyManager({ dungeon }: EnemyManagerProps) {
  const { camera } = useThree();
  const [enemyList, setEnemyList] = useState<EnemyEntity[]>(() => [...runtime.enemies]);
  const groupRefs = useRef<Map<string, THREE.Group>>(new Map());
  const hpBarRefs = useRef<Map<string, THREE.Mesh>>(new Map());
  const windupRefs = useRef<Map<string, THREE.Mesh>>(new Map());
  const seenVersionRef = useRef(runtime.enemyVersion);

  useEffect(() => {
    setEnemyList([...runtime.enemies]);
    seenVersionRef.current = runtime.enemyVersion;
  }, [dungeon]);

  const projectToScreenPercent = (wx: number, wy: number, wz: number) => {
    _projVec.set(wx, wy, wz).project(camera);
    return {
      x: THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * 100, 14, 86),
      y: THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * 100, 14, 80),
    };
  };

  const applyDamageToEnemy = (
    enemy: EnemyEntity,
    dmg: number,
    isCrit: boolean,
    knockDirX: number,
    knockDirZ: number,
    lifesteal: number
  ) => {
    if (enemy.state === 'dead') return;
    const state = useGameStore.getState();

    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlash = 0.22;
    const kbForce = enemy.isBoss ? 2.2 : enemy.kind === 'guardian' ? 4.2 : 7.5;
    enemy.knockbackX = knockDirX * kbForce;
    enemy.knockbackZ = knockDirZ * kbForce;

    audio.playHit(isCrit);
    spawnParticles(
      enemy.x,
      enemy.height * 0.55,
      enemy.z,
      isCrit ? '#fbbf24' : '#f43f5e',
      isCrit ? 18 : 10,
      isCrit ? 5.2 : 3.6,
      0.13
    );

    if (isCrit || enemy.isBoss) {
      runtime.hitstopTimer = isCrit ? 0.048 : 0.025;
      runtime.shakeTrauma = Math.min(1, runtime.shakeTrauma + (isCrit ? 0.38 : 0.16));
    }

    if (lifesteal > 0) {
      state.healPlayer(lifesteal);
    }

    const scr = projectToScreenPercent(enemy.x, enemy.height * 0.85, enemy.z);
    state.spawnFloatingDamage({
      amount: dmg,
      isCrit,
      isPlayerHit: false,
      screenX: scr.x + (Math.random() - 0.5) * 4,
      screenY: scr.y,
    });

    // Boss Phase 2 enrage transition at 50% HP
    if (enemy.isBoss && enemy.phase === 1 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.phase = 2;
      enemy.speed *= 1.24;
      enemy.attackCooldown *= 0.8;
      audio.playBossRoar();
      runtime.shakeTrauma = 0.85;
      spawnParticles(enemy.x, 1.8, enemy.z, '#f43f5e', 34, 7.5, 0.22);
      state.pushToast(`${enemy.name} enters Phase II — Enraged!`, '#f43f5e');
    }

    // Handle Death
    if (enemy.hp <= 0) {
      enemy.state = 'dead';
      enemy.deathTimer = 0.55;
      audio.playEnemyDeath();
      spawnParticles(
        enemy.x,
        enemy.height * 0.5,
        enemy.z,
        enemy.isBoss ? '#fbbf24' : '#a855f7',
        enemy.isBoss ? 48 : 22,
        enemy.isBoss ? 8.0 : 5.0,
        0.18
      );

      state.gainXp(enemy.xpReward, enemy.isBoss);

      // Drop Coins
      runtime.loot.push({
        id: `coin_${Date.now()}_${Math.random()}`,
        x: enemy.x + (Math.random() - 0.5) * 0.7,
        y: 0.4,
        z: enemy.z + (Math.random() - 0.5) * 0.7,
        kind: 'coin',
        goldAmount: enemy.goldReward,
        collected: false,
        spawnTime: performance.now() / 1000,
      });

      // Drop Gear / Potions
      if (enemy.isBoss) {
        state.setActiveBoss(null);
        state.setExitUnlocked(true);
        state.pushToast(`${enemy.name} vanquished! The Exit Portal is now unsealed.`, '#fbbf24');
        // Guaranteed Epic/Legendary Boss Drops
        for (let k = 0; k < 2; k++) {
          const ang = k * Math.PI + 0.4;
          runtime.loot.push({
            id: `bossloot_${Date.now()}_${k}`,
            x: enemy.x + Math.cos(ang) * 1.4,
            y: 0.55,
            z: enemy.z + Math.sin(ang) * 1.4,
            kind: 'item',
            item: generateProceduralItem(dungeon.floor, 'boss'),
            collected: false,
            spawnTime: performance.now() / 1000,
          });
        }
      } else if (enemy.kind === 'guardian' || Math.random() < 0.45) {
        const dropItem =
          Math.random() < 0.35
            ? createHealthPotion(dungeon.floor)
            : generateProceduralItem(dungeon.floor, enemy.kind === 'guardian' ? 'chest' : 'enemy');
        runtime.loot.push({
          id: `item_${Date.now()}_${Math.random()}`,
          x: enemy.x + (Math.random() - 0.5) * 0.8,
          y: 0.5,
          z: enemy.z + (Math.random() - 0.5) * 0.8,
          kind: 'item',
          item: dropItem,
          collected: false,
          spawnTime: performance.now() / 1000,
        });
      }

      runtime.lootVersion++;
    }
  };

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = clock.getElapsedTime();
    const state = useGameStore.getState();

    if (seenVersionRef.current !== runtime.enemyVersion) {
      seenVersionRef.current = runtime.enemyVersion;
      setEnemyList([...runtime.enemies]);
    }

    if (state.phase !== 'playing') return;
    if (runtime.hitstopTimer > 0) return;

    // 1. Resolve Pending Player Attack (Melee Arc or Astral Staff Projectile)
    if (runtime.pendingAttack) {
      const atk = runtime.pendingAttack;
      runtime.pendingAttack = null;

      if (atk.isStaff) {
        // Spawn homing-free high-speed player arcane bolt
        runtime.projectiles.push({
          id: `pbolt_${Date.now()}_${Math.random()}`,
          fromPlayer: true,
          x: atk.originX + atk.dirX * 0.7,
          y: atk.originY - 0.14 + atk.dirY * 0.7,
          z: atk.originZ + atk.dirZ * 0.7,
          vx: atk.dirX * 22,
          vy: atk.dirY * 22,
          vz: atk.dirZ * 22,
          damage: atk.damage,
          radius: 0.24,
          color: atk.accentColor,
          life: 1.4,
          maxLife: 1.4,
        });
      } else {
        // Melee cone + distance check
        for (const enemy of runtime.enemies) {
          if (enemy.state === 'dead') continue;
          const dx = enemy.x - atk.originX;
          const dz = enemy.z - atk.originZ;
          const dist = Math.hypot(dx, dz);
          if (dist > atk.range + enemy.radius) continue;

          const nx = dx / (dist || 1);
          const nz = dz / (dist || 1);
          const lookFlatLen = Math.hypot(atk.dirX, atk.dirZ) || 1;
          const dot = (nx * atk.dirX + nz * atk.dirZ) / lookFlatLen;

          if (dot > 0.42 || dist < enemy.radius + 0.85) {
            applyDamageToEnemy(enemy, atk.damage, atk.isCrit, nx, nz, atk.lifesteal);
          }
        }
      }
    }

    // 2. Update Active Projectiles
    for (let i = runtime.projectiles.length - 1; i >= 0; i--) {
      const p = runtime.projectiles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      // Wall hit check
      const col = resolveCircleDungeonCollision(dungeon, runtime.doors, p.x, p.z, p.radius * 0.7);
      if (col.collided || p.life <= 0 || p.y < 0.1 || p.y > dungeon.wallHeight - 0.1) {
        spawnParticles(p.x, Math.max(0.2, p.y), p.z, p.color, 8, 3.0, 0.1);
        runtime.projectiles.splice(i, 1);
        continue;
      }

      if (p.fromPlayer) {
        let hit = false;
        for (const enemy of runtime.enemies) {
          if (enemy.state === 'dead') continue;
          const d = Math.hypot(p.x - enemy.x, p.z - enemy.z);
          if (d < enemy.radius + p.radius + 0.22 && p.y >= 0 && p.y <= enemy.height + 0.4) {
            const len = Math.hypot(p.vx, p.vz) || 1;
            const stats = state.getComputedStats();
            const isCrit = Math.random() < stats.critChance;
            applyDamageToEnemy(
              enemy,
              isCrit ? Math.round(p.damage * 1.4) : p.damage,
              isCrit,
              p.vx / len,
              p.vz / len,
              stats.lifesteal
            );
            hit = true;
            break;
          }
        }
        if (hit) runtime.projectiles.splice(i, 1);
      } else {
        // Enemy magic bolt hitting player
        const dPlayer = Math.hypot(p.x - runtime.px, p.z - runtime.pz);
        if (dPlayer < 0.65 + p.radius && Math.abs(p.y - (runtime.py + 1.15)) < 1.1) {
          if (runtime.invulnTimer <= 0) {
            const perfect =
              runtime.isBlocking && performance.now() - runtime.blockStartTime < 280;
            state.takePlayerDamage(p.damage, runtime.isBlocking, perfect);
            runtime.invulnTimer = 0.45;
            spawnParticles(p.x, p.y, p.z, perfect ? '#38bdf8' : p.color, 12, 4.0, 0.13);
          }
          runtime.projectiles.splice(i, 1);
        }
      }
    }

    // 3. Update Boss Ground-Slam Shockwaves
    for (let i = runtime.shockwaves.length - 1; i >= 0; i--) {
      const sw = runtime.shockwaves[i];
      sw.radius += sw.speed * dt;
      if (!sw.hitPlayer && runtime.py < 0.72 && runtime.invulnTimer <= 0) {
        const distPlayer = Math.hypot(runtime.px - sw.x, runtime.pz - sw.z);
        if (Math.abs(distPlayer - sw.radius) < 0.75) {
          sw.hitPlayer = true;
          const perfect =
            runtime.isBlocking && performance.now() - runtime.blockStartTime < 280;
          state.takePlayerDamage(sw.damage, runtime.isBlocking, perfect);
          runtime.invulnTimer = 0.55;
        }
      }
      if (sw.radius >= sw.maxRadius) {
        runtime.shockwaves.splice(i, 1);
      }
    }

    // 4. Update Enemy AI, Pathfinding, Attacks & Visual Transforms
    let activeBossHud: EnemyEntity | null = null;
    let removedAny = false;

    for (let i = runtime.enemies.length - 1; i >= 0; i--) {
      const enemy = runtime.enemies[i];
      const grp = groupRefs.current.get(enemy.id);
      const hpMesh = hpBarRefs.current.get(enemy.id);
      const windupRing = windupRefs.current.get(enemy.id);

      // Death animation shrink & removal
      if (enemy.state === 'dead') {
        enemy.deathTimer -= dt;
        if (grp) {
          const s = Math.max(0.01, enemy.deathTimer / 0.55);
          grp.scale.set(s, s * 0.4, s);
          grp.position.y = (1 - s) * -0.25;
        }
        if (enemy.deathTimer <= 0) {
          runtime.enemies.splice(i, 1);
          removedAny = true;
        }
        continue;
      }

      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.stunTimer > 0) enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);
      if (enemy.attackTimer > 0) enemy.attackTimer = Math.max(0, enemy.attackTimer - dt);

      const dxPlayer = runtime.px - enemy.x;
      const dzPlayer = runtime.pz - enemy.z;
      const distToPlayer = Math.hypot(dxPlayer, dzPlayer);

      if (enemy.isBoss && distToPlayer < 24) {
        activeBossHud = enemy;
      }

      // Apply decaying knockback
      if (Math.hypot(enemy.knockbackX, enemy.knockbackZ) > 0.15) {
        const res = resolveCircleDungeonCollision(
          dungeon,
          runtime.doors,
          enemy.x + enemy.knockbackX * dt,
          enemy.z + enemy.knockbackZ * dt,
          enemy.radius
        );
        enemy.x = res.x;
        enemy.z = res.z;
        enemy.knockbackX = THREE.MathUtils.damp(enemy.knockbackX, 0, 10, dt);
        enemy.knockbackZ = THREE.MathUtils.damp(enemy.knockbackZ, 0, 10, dt);
      }

      const canSee =
        distToPlayer < enemy.detectionRange &&
        hasLineOfSight(dungeon, runtime.doors, enemy.x, enemy.z, runtime.px, runtime.pz);

      // AI State Machine
      if (enemy.stunTimer <= 0) {
        if (enemy.state === 'idle') {
          if (canSee || distToPlayer < 6.5) {
            enemy.state = 'chase';
            if (enemy.isBoss) {
              audio.playBossRoar();
              state.pushToast(`${enemy.name}, ${enemy.title} awakens!`, '#c084fc');
            }
          }
        } else if (enemy.state === 'windup') {
          // Face player during telegraph windup
          enemy.rotY = Math.atan2(dxPlayer, dzPlayer);
          enemy.windupTimer -= dt;
          if (enemy.windupTimer <= 0) {
            enemy.isWindingUp = false;
            enemy.state = 'chase';
            enemy.attackTimer = enemy.attackCooldown;

            // Execute Enemy Attack
            if (enemy.kind === 'dark_mage') {
              const dirLen = distToPlayer || 1;
              audio.playSpellCast(false);
              runtime.projectiles.push({
                id: `mbolt_${Date.now()}_${Math.random()}`,
                fromPlayer: false,
                x: enemy.x + (dxPlayer / dirLen) * 0.6,
                y: 1.55,
                z: enemy.z + (dzPlayer / dirLen) * 0.6,
                vx: (dxPlayer / dirLen) * 11.5,
                vy: ((runtime.py + 1.25 - 1.55) / dirLen) * 11.5,
                vz: (dzPlayer / dirLen) * 11.5,
                damage: enemy.damage,
                radius: 0.25,
                color: '#c084fc',
                life: 2.6,
                maxLife: 2.6,
              });
            } else if (enemy.isBoss && distToPlayer > enemy.attackRange + 0.8) {
              // Boss Ranged Arcane Volley
              audio.playSpellCast(false);
              const baseAng = Math.atan2(dxPlayer, dzPlayer);
              const spreads = enemy.phase === 2 ? [-0.26, 0, 0.26] : [0];
              for (const off of spreads) {
                const ang = baseAng + off;
                runtime.projectiles.push({
                  id: `bbolt_${Date.now()}_${Math.random()}`,
                  fromPlayer: false,
                  x: enemy.x + Math.sin(ang) * 1.1,
                  y: 2.0,
                  z: enemy.z + Math.cos(ang) * 1.1,
                  vx: Math.sin(ang) * 12.8,
                  vy: -0.6,
                  vz: Math.cos(ang) * 12.8,
                  damage: Math.round(enemy.damage * 0.85),
                  radius: 0.34,
                  color: enemy.phase === 2 ? '#f43f5e' : '#c084fc',
                  life: 2.8,
                  maxLife: 2.8,
                });
              }
            } else if (distToPlayer <= enemy.attackRange + 1.05) {
              // Melee strike hits player
              if (runtime.invulnTimer <= 0) {
                const perfect =
                  runtime.isBlocking && performance.now() - runtime.blockStartTime < 280;
                state.takePlayerDamage(enemy.damage, runtime.isBlocking, perfect);
                runtime.invulnTimer = 0.55;
                if (perfect) {
                  // Stun enemy on perfect parry!
                  enemy.stunTimer = 1.25;
                  spawnParticles(enemy.x, enemy.height * 0.6, enemy.z, '#38bdf8', 16, 4.5, 0.14);
                }
              }
            }
          }
        } else if (enemy.state === 'chase') {
          // Boss special ground-slam shockwave in Phase 2 (or periodically in Phase 1)
          if (enemy.isBoss) {
            enemy.specialTimer -= dt;
            if (enemy.specialTimer <= 0 && distToPlayer < 13) {
              enemy.specialTimer = enemy.phase === 2 ? 4.2 : 6.5;
              audio.playBossRoar();
              runtime.shakeTrauma = Math.min(1, runtime.shakeTrauma + 0.55);
              runtime.shockwaves.push({
                id: `sw_${Date.now()}`,
                x: enemy.x,
                z: enemy.z,
                radius: 1.0,
                maxRadius: enemy.phase === 2 ? 11.5 : 8.5,
                speed: enemy.phase === 2 ? 7.6 : 5.8,
                damage: Math.round(enemy.damage * 0.9),
                hitPlayer: false,
                color: enemy.phase === 2 ? '#f43f5e' : '#a855f7',
              });
            }
          }

          // Check attack range
          const inAttackRange =
            enemy.kind === 'dark_mage'
              ? distToPlayer <= enemy.attackRange && canSee
              : enemy.isBoss
                ? distToPlayer <= enemy.attackRange || (distToPlayer < 14 && canSee && Math.random() < 0.015)
                : distToPlayer <= enemy.attackRange;

          if (inAttackRange && enemy.attackTimer <= 0) {
            enemy.state = 'windup';
            enemy.isWindingUp = true;
            enemy.windupTimer =
              enemy.kind === 'goblin'
                ? 0.28
                : enemy.kind === 'guardian' || enemy.isBoss
                  ? 0.55
                  : 0.42;
          } else {
            // Move intelligently via BFS step or direct line of sight
            const keepDistance = enemy.kind === 'dark_mage' && distToPlayer < 6.0 && canSee;
            const target = getNextPathTarget(
              dungeon,
              runtime.doors,
              enemy.x,
              enemy.z,
              runtime.px,
              runtime.pz
            );
            const tdx = target.x - enemy.x;
            const tdz = target.z - enemy.z;
            const tLen = Math.hypot(tdx, tdz) || 1;
            const moveSign = keepDistance ? -0.65 : 1;

            // Separation from other enemies so they don't stack into one point
            let sepX = 0;
            let sepZ = 0;
            for (const other of runtime.enemies) {
              if (other === enemy || other.state === 'dead') continue;
              const sdx = enemy.x - other.x;
              const sdz = enemy.z - other.z;
              const sDist = Math.hypot(sdx, sdz);
              const minSep = enemy.radius + other.radius + 0.35;
              if (sDist > 0.001 && sDist < minSep) {
                sepX += (sdx / sDist) * (minSep - sDist) * 2.5;
                sepZ += (sdz / sDist) * (minSep - sDist) * 2.5;
              }
            }

            const moveX = ((tdx / tLen) * enemy.speed * moveSign + sepX) * dt;
            const moveZ = ((tdz / tLen) * enemy.speed * moveSign + sepZ) * dt;

            const resolved = resolveCircleDungeonCollision(
              dungeon,
              runtime.doors,
              enemy.x + moveX,
              enemy.z + moveZ,
              enemy.radius
            );
            enemy.x = resolved.x;
            enemy.z = resolved.z;

            // Smooth turn toward movement/player
            const desiredRot = Math.atan2(dxPlayer, dzPlayer);
            let diff = desiredRot - enemy.rotY;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            enemy.rotY += diff * Math.min(1, dt * 8);
          }
        }
      }

      // Sync 3D Group Transform & Procedural Animations
      if (grp) {
        const hop =
          enemy.kind === 'slime'
            ? Math.abs(Math.sin(t * 4.5 + enemy.animSeed)) * 0.32
            : enemy.kind === 'dark_mage'
              ? 0.16 + Math.sin(t * 2.8 + enemy.animSeed) * 0.12
              : enemy.state === 'chase'
                ? Math.abs(Math.sin(t * 7.5 + enemy.animSeed)) * 0.08
                : 0;

        grp.position.set(enemy.x, hop, enemy.z);
        grp.rotation.y = enemy.rotY;

        // Squash-and-stretch on Slime / Hit Flash pulse / Windup lean
        if (enemy.hitFlash > 0) {
          const pulse = 1 + enemy.hitFlash * 0.7;
          grp.scale.set(pulse, 1 / Math.sqrt(pulse), pulse);
        } else if (enemy.kind === 'slime') {
          const sq = 1 + Math.sin(t * 4.5 + enemy.animSeed) * 0.12;
          grp.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
        } else if (enemy.isWindingUp) {
          grp.scale.set(1.06, 1.08, 1.06);
        } else {
          grp.scale.set(1, 1, 1);
        }
      }

      // Windup telegraph floor ring
      if (windupRing) {
        windupRing.visible = enemy.isWindingUp;
        if (enemy.isWindingUp) {
          const s = 1 + Math.sin(t * 24) * 0.12;
          windupRing.scale.set(s, s, 1);
        }
      }

      // Overhead world-space HP bar
      if (hpMesh && !enemy.isBoss) {
        const injured = enemy.hp < enemy.maxHp;
        hpMesh.visible = injured;
        if (injured) {
          const ratio = Math.max(0.02, enemy.hp / enemy.maxHp);
          hpMesh.scale.set(ratio, 1, 1);
          hpMesh.lookAt(camera.position);
        }
      }
    }

    // Update Boss HUD state
    if (activeBossHud) {
      state.setActiveBoss({
        id: activeBossHud.id,
        name: activeBossHud.name,
        title: activeBossHud.title ?? 'Dungeon Boss',
        hp: activeBossHud.hp,
        maxHp: activeBossHud.maxHp,
        phase: activeBossHud.phase,
      });
    } else if (state.activeBoss) {
      state.setActiveBoss(null);
    }

    if (removedAny) {
      runtime.enemyVersion++;
      setEnemyList([...runtime.enemies]);
    }
  });

  return (
    <group>
      {enemyList.map((enemy) => (
        <EnemyVisualMesh
          key={enemy.id}
          enemy={enemy}
          groupRef={(el) => {
            if (el) groupRefs.current.set(enemy.id, el);
            else groupRefs.current.delete(enemy.id);
          }}
          hpBarRef={(el) => {
            if (el) hpBarRefs.current.set(enemy.id, el);
            else hpBarRefs.current.delete(enemy.id);
          }}
          windupRingRef={(el) => {
            if (el) windupRefs.current.set(enemy.id, el);
            else windupRefs.current.delete(enemy.id);
          }}
        />
      ))}
    </group>
  );
}
