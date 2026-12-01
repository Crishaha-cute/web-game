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
import { ENEMY_MATS } from '../../game/enemyAssets';

interface EnemyManagerProps {
  dungeon: DungeonData;
}

const _projVec = new THREE.Vector3();

// Composite 3D models per enemy archetype using shared ENEMY_MATS (zero material/shader duplication!)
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
      <mesh position={[0, 0.11, 0]} rotation={[-Math.PI / 2, 0, 0]} material={ENEMY_MATS.shadowDisc}>
        <circleGeometry args={[enemy.radius * 0.95, 12]} />
      </mesh>

      {/* Windup Telegraph Ground Ring */}
      <mesh
        ref={windupRingRef}
        position={[0, 0.13, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={ENEMY_MATS.windupRing}
        visible={false}
      >
        <ringGeometry args={[enemy.radius * 0.85, enemy.radius * 1.32, 16]} />
      </mesh>

      {enemy.kind === 'slime' && (
        <group>
          <mesh position={[0, 0.52, 0]} material={ENEMY_MATS.slimeOuter}>
            <dodecahedronGeometry args={[0.62, 0]} />
          </mesh>
          <mesh position={[0, 0.5, 0]} material={ENEMY_MATS.slimeCore}>
            <octahedronGeometry args={[0.26, 0]} />
          </mesh>
          <mesh position={[-0.2, 0.62, 0.48]} material={ENEMY_MATS.eyeYellow}>
            <boxGeometry args={[0.11, 0.11, 0.08]} />
          </mesh>
          <mesh position={[0.2, 0.62, 0.48]} material={ENEMY_MATS.eyeYellow}>
            <boxGeometry args={[0.11, 0.11, 0.08]} />
          </mesh>
        </group>
      )}

      {enemy.kind === 'skeleton' && (
        <group>
          <mesh position={[-0.14, 0.45, 0]} material={ENEMY_MATS.bone}>
            <boxGeometry args={[0.09, 0.85, 0.09]} />
          </mesh>
          <mesh position={[0.14, 0.45, 0]} material={ENEMY_MATS.bone}>
            <boxGeometry args={[0.09, 0.85, 0.09]} />
          </mesh>
          <mesh position={[0, 1.15, 0]} material={ENEMY_MATS.bone}>
            <boxGeometry args={[0.46, 0.56, 0.24]} />
          </mesh>
          <mesh position={[-0.32, 1.36, 0]} material={ENEMY_MATS.darkSteel}>
            <dodecahedronGeometry args={[0.14, 0]} />
          </mesh>
          <mesh position={[0.32, 1.36, 0]} material={ENEMY_MATS.darkSteel}>
            <dodecahedronGeometry args={[0.14, 0]} />
          </mesh>
          <mesh position={[0, 1.66, 0]} material={ENEMY_MATS.boneBright}>
            <boxGeometry args={[0.32, 0.34, 0.32]} />
          </mesh>
          <mesh position={[-0.08, 1.68, 0.165]} material={ENEMY_MATS.eyeBlue}>
            <boxGeometry args={[0.07, 0.06, 0.02]} />
          </mesh>
          <mesh position={[0.08, 1.68, 0.165]} material={ENEMY_MATS.eyeBlue}>
            <boxGeometry args={[0.07, 0.06, 0.02]} />
          </mesh>
          <mesh position={[0.42, 1.18, 0.36]} rotation={[0.55, 0, -0.15]} material={ENEMY_MATS.bladeSteel}>
            <boxGeometry args={[0.06, 0.92, 0.03]} />
          </mesh>
          <mesh position={[-0.38, 1.12, 0.26]} rotation={[0, 0.4, 0]} material={ENEMY_MATS.bucklerIron}>
            <cylinderGeometry args={[0.28, 0.28, 0.06, 8]} />
          </mesh>
        </group>
      )}

      {enemy.kind === 'goblin' && (
        <group>
          <mesh position={[-0.14, 0.3, 0]} material={ENEMY_MATS.goblinLeg}>
            <boxGeometry args={[0.14, 0.52, 0.18]} />
          </mesh>
          <mesh position={[0.14, 0.3, 0]} material={ENEMY_MATS.goblinLeg}>
            <boxGeometry args={[0.14, 0.52, 0.18]} />
          </mesh>
          <mesh position={[0, 0.78, 0.05]} rotation={[0.22, 0, 0]} material={ENEMY_MATS.goblinLeather}>
            <boxGeometry args={[0.44, 0.52, 0.28]} />
          </mesh>
          <mesh position={[0, 1.18, 0.12]} material={ENEMY_MATS.goblinSkin}>
            <dodecahedronGeometry args={[0.22, 0]} />
          </mesh>
          <mesh position={[-0.28, 1.22, 0.1]} rotation={[0, 0, 1.1]} material={ENEMY_MATS.goblinSkin}>
            <coneGeometry args={[0.06, 0.26, 4]} />
          </mesh>
          <mesh position={[0.28, 1.22, 0.1]} rotation={[0, 0, -1.1]} material={ENEMY_MATS.goblinSkin}>
            <coneGeometry args={[0.06, 0.26, 4]} />
          </mesh>
          <mesh position={[-0.08, 1.2, 0.31]} material={ENEMY_MATS.eyeAmber}>
            <boxGeometry args={[0.07, 0.06, 0.04]} />
          </mesh>
          <mesh position={[0.08, 1.2, 0.31]} material={ENEMY_MATS.eyeAmber}>
            <boxGeometry args={[0.07, 0.06, 0.04]} />
          </mesh>
          <mesh position={[0.34, 0.82, 0.34]} rotation={[1.0, 0, 0]} material={ENEMY_MATS.daggerSteel}>
            <coneGeometry args={[0.05, 0.48, 4]} />
          </mesh>
          <mesh position={[-0.34, 0.82, 0.34]} rotation={[1.0, 0, 0]} material={ENEMY_MATS.daggerSteel}>
            <coneGeometry args={[0.05, 0.48, 4]} />
          </mesh>
        </group>
      )}

      {enemy.kind === 'dark_mage' && (
        <group>
          <mesh position={[0, 0.96, 0]} material={ENEMY_MATS.mageRobe}>
            <coneGeometry args={[0.48, 1.56, 7]} />
          </mesh>
          <mesh position={[0, 1.15, 0]} material={ENEMY_MATS.mageSash}>
            <cylinderGeometry args={[0.32, 0.38, 0.18, 7]} />
          </mesh>
          <mesh position={[0, 1.82, 0]} material={ENEMY_MATS.mageHood}>
            <coneGeometry args={[0.28, 0.48, 6]} />
          </mesh>
          <mesh position={[-0.08, 1.72, 0.18]} material={ENEMY_MATS.eyeViolet}>
            <boxGeometry args={[0.07, 0.06, 0.04]} />
          </mesh>
          <mesh position={[0.08, 1.72, 0.18]} material={ENEMY_MATS.eyeViolet}>
            <boxGeometry args={[0.07, 0.06, 0.04]} />
          </mesh>
          <mesh position={[0, 1.78, -0.1]} rotation={[0.3, 0, 0]} material={ENEMY_MATS.arcanePurple}>
            <torusGeometry args={[0.42, 0.025, 5, 14]} />
          </mesh>
          <mesh position={[0.44, 1.15, 0.28]} material={ENEMY_MATS.darkSteel}>
            <cylinderGeometry args={[0.032, 0.03, 1.75, 5]} />
          </mesh>
          <mesh position={[0.44, 2.08, 0.28]} material={ENEMY_MATS.arcanePurple}>
            <octahedronGeometry args={[0.14, 0]} />
          </mesh>
        </group>
      )}

      {enemy.kind === 'guardian' && (
        <group>
          <mesh position={[-0.24, 0.52, 0]} material={ENEMY_MATS.guardGreave}>
            <boxGeometry args={[0.28, 1.0, 0.34]} />
          </mesh>
          <mesh position={[0.24, 0.52, 0]} material={ENEMY_MATS.guardGreave}>
            <boxGeometry args={[0.28, 1.0, 0.34]} />
          </mesh>
          <mesh position={[0, 1.48, 0]} material={ENEMY_MATS.guardCuirass}>
            <boxGeometry args={[0.92, 1.02, 0.56]} />
          </mesh>
          <mesh position={[0, 1.54, 0.29]} material={ENEMY_MATS.arcaneBlue}>
            <octahedronGeometry args={[0.16, 0]} />
          </mesh>
          <mesh position={[-0.64, 1.86, 0]} material={ENEMY_MATS.darkSteel}>
            <dodecahedronGeometry args={[0.28, 0]} />
          </mesh>
          <mesh position={[0.64, 1.86, 0]} material={ENEMY_MATS.darkSteel}>
            <dodecahedronGeometry args={[0.28, 0]} />
          </mesh>
          <mesh position={[0, 2.24, 0]} material={ENEMY_MATS.guardHelm}>
            <boxGeometry args={[0.44, 0.48, 0.46]} />
          </mesh>
          <mesh position={[0, 2.24, 0.24]} material={ENEMY_MATS.eyeBlue}>
            <boxGeometry args={[0.3, 0.08, 0.04]} />
          </mesh>
          <mesh position={[0.74, 1.45, 0.36]} rotation={[0.25, 0, 0]} material={ENEMY_MATS.bucklerIron}>
            <cylinderGeometry args={[0.04, 0.04, 2.5, 5]} />
          </mesh>
          <mesh position={[0.74, 2.48, 0.64]} material={ENEMY_MATS.daggerSteel}>
            <boxGeometry args={[0.06, 0.68, 0.38]} />
          </mesh>
        </group>
      )}

      {enemy.kind === 'boss' && (
        <group>
          <mesh position={[-0.4, 0.72, 0]} material={ENEMY_MATS.bossArmorDark}>
            <boxGeometry args={[0.42, 1.4, 0.48]} />
          </mesh>
          <mesh position={[0.4, 0.72, 0]} material={ENEMY_MATS.bossArmorDark}>
            <boxGeometry args={[0.42, 1.4, 0.48]} />
          </mesh>
          <mesh position={[0, 2.02, 0]} material={ENEMY_MATS.bossArmorDark}>
            <boxGeometry args={[1.45, 1.38, 0.82]} />
          </mesh>
          <mesh
            position={[0, 2.08, 0.44]}
            material={enemy.phase === 2 ? ENEMY_MATS.bossCoreP2 : ENEMY_MATS.bossCoreP1}
          >
            <octahedronGeometry args={[0.3, 0]} />
          </mesh>
          <mesh position={[-0.96, 2.56, 0]} material={ENEMY_MATS.bossArmorMid}>
            <dodecahedronGeometry args={[0.42, 0]} />
          </mesh>
          <mesh position={[0.96, 2.56, 0]} material={ENEMY_MATS.bossArmorMid}>
            <dodecahedronGeometry args={[0.42, 0]} />
          </mesh>
          <mesh position={[0, 3.04, 0]} material={ENEMY_MATS.bossArmorDark}>
            <boxGeometry args={[0.6, 0.66, 0.62]} />
          </mesh>
          <mesh position={[-0.36, 3.48, 0]} rotation={[0, 0, 0.35]} material={ENEMY_MATS.bossGold}>
            <coneGeometry args={[0.11, 0.64, 5]} />
          </mesh>
          <mesh position={[0.36, 3.48, 0]} rotation={[0, 0, -0.35]} material={ENEMY_MATS.bossGold}>
            <coneGeometry args={[0.11, 0.64, 5]} />
          </mesh>
          <mesh
            position={[0, 3.06, 0.32]}
            material={enemy.phase === 2 ? ENEMY_MATS.bossVisorP2 : ENEMY_MATS.bossVisorP1}
          >
            <boxGeometry args={[0.42, 0.1, 0.04]} />
          </mesh>
          <mesh
            position={[0, 2.95, -0.22]}
            rotation={[0.2, 0, 0]}
            material={enemy.phase === 2 ? ENEMY_MATS.bossCoreP2 : ENEMY_MATS.bossCoreP1}
          >
            <torusGeometry args={[0.92, 0.05, 6, 18]} />
          </mesh>
          <mesh position={[1.1, 1.95, 0.56]} rotation={[0.45, 0, -0.1]} material={ENEMY_MATS.bladeSteel}>
            <boxGeometry args={[0.16, 2.65, 0.08]} />
          </mesh>
          <mesh
            position={[1.1, 2.02, 0.62]}
            rotation={[0.45, 0, -0.1]}
            material={enemy.phase === 2 ? ENEMY_MATS.bossCoreP2 : ENEMY_MATS.bossCoreP1}
          >
            <boxGeometry args={[0.05, 2.2, 0.04]} />
          </mesh>
        </group>
      )}

      {!enemy.isBoss && (
        <group position={[0, enemy.height + 0.34, 0]}>
          <mesh ref={hpBarRef} material={ENEMY_MATS.hpBar} visible={false}>
            <planeGeometry args={[1.0, 0.1]} />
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
  const pathCacheRef = useRef<Map<string, { x: number; z: number; nextRefresh: number }>>(new Map());
  const seenVersionRef = useRef(runtime.enemyVersion);

  useEffect(() => {
    setEnemyList([...runtime.enemies]);
    pathCacheRef.current.clear();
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
      isCrit ? 14 : 8,
      isCrit ? 5.0 : 3.5,
      0.13
    );

    if (isCrit || enemy.isBoss) {
      runtime.hitstopTimer = isCrit ? 0.045 : 0.024;
      runtime.shakeTrauma = Math.min(1, runtime.shakeTrauma + (isCrit ? 0.36 : 0.16));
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

    if (enemy.isBoss && enemy.phase === 1 && enemy.hp > 0 && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.phase = 2;
      enemy.speed *= 1.24;
      enemy.attackCooldown *= 0.8;
      audio.playBossRoar();
      runtime.shakeTrauma = 0.82;
      spawnParticles(enemy.x, 1.8, enemy.z, '#f43f5e', 26, 7.2, 0.2);
      state.pushToast(`${enemy.name} enters Phase II — Enraged!`, '#f43f5e');
      // Refresh visual mesh to switch Boss Phase 2 crimson core/visor
      setEnemyList([...runtime.enemies]);
    }

    if (enemy.hp <= 0) {
      enemy.state = 'dead';
      enemy.deathTimer = 0.52;
      audio.playEnemyDeath();
      spawnParticles(
        enemy.x,
        enemy.height * 0.5,
        enemy.z,
        enemy.isBoss ? '#fbbf24' : '#a855f7',
        enemy.isBoss ? 36 : 16,
        enemy.isBoss ? 7.5 : 4.8,
        0.16
      );

      state.gainXp(enemy.xpReward, enemy.isBoss);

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

      if (enemy.isBoss) {
        state.setActiveBoss(null);
        state.setExitUnlocked(true);
        state.pushToast(`${enemy.name} vanquished! The Exit Portal is now unsealed.`, '#fbbf24');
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

    // 1. Resolve Pending Player Attack
    if (runtime.pendingAttack) {
      const atk = runtime.pendingAttack;
      runtime.pendingAttack = null;

      if (atk.isStaff) {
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

      const col = resolveCircleDungeonCollision(dungeon, runtime.doors, p.x, p.z, p.radius * 0.7);
      if (col.collided || p.life <= 0 || p.y < 0.1 || p.y > dungeon.wallHeight - 0.1) {
        spawnParticles(p.x, Math.max(0.2, p.y), p.z, p.color, 6, 3.0, 0.1);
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
        const dPlayer = Math.hypot(p.x - runtime.px, p.z - runtime.pz);
        if (dPlayer < 0.65 + p.radius && Math.abs(p.y - (runtime.py + 1.15)) < 1.1) {
          if (runtime.invulnTimer <= 0) {
            const perfect =
              runtime.isBlocking && performance.now() - runtime.blockStartTime < 280;
            state.takePlayerDamage(p.damage, runtime.isBlocking, perfect);
            runtime.invulnTimer = 0.45;
            spawnParticles(p.x, p.y, p.z, perfect ? '#38bdf8' : p.color, 10, 4.0, 0.13);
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

    // 4. Update Enemy AI, Throttled BFS Navigation & Distance-Culled Meshes
    let activeBossHud: EnemyEntity | null = null;
    let removedAny = false;

    for (let i = runtime.enemies.length - 1; i >= 0; i--) {
      const enemy = runtime.enemies[i];
      const grp = groupRefs.current.get(enemy.id);
      const hpMesh = hpBarRefs.current.get(enemy.id);
      const windupRing = windupRefs.current.get(enemy.id);

      if (enemy.state === 'dead') {
        enemy.deathTimer -= dt;
        if (grp) {
          grp.visible = true;
          const s = Math.max(0.01, enemy.deathTimer / 0.52);
          grp.scale.set(s, s * 0.4, s);
          grp.position.y = (1 - s) * -0.25;
        }
        if (enemy.deathTimer <= 0) {
          pathCacheRef.current.delete(enemy.id);
          runtime.enemies.splice(i, 1);
          removedAny = true;
        }
        continue;
      }

      const dxPlayer = runtime.px - enemy.x;
      const dzPlayer = runtime.pz - enemy.z;
      const distSq = dxPlayer * dxPlayer + dzPlayer * dzPlayer;

      // Distance-cull far idle enemies completely behind fog (> 30m)
      if (distSq > 900 && enemy.state === 'idle' && !enemy.isBoss) {
        if (grp && grp.visible) grp.visible = false;
        continue;
      }
      if (grp && !grp.visible) grp.visible = true;

      const distToPlayer = Math.sqrt(distSq);

      if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
      if (enemy.stunTimer > 0) enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);
      if (enemy.attackTimer > 0) enemy.attackTimer = Math.max(0, enemy.attackTimer - dt);

      if (enemy.isBoss && distToPlayer < 24) {
        activeBossHud = enemy;
      }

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
          enemy.rotY = Math.atan2(dxPlayer, dzPlayer);
          enemy.windupTimer -= dt;
          if (enemy.windupTimer <= 0) {
            enemy.isWindingUp = false;
            enemy.state = 'chase';
            enemy.attackTimer = enemy.attackCooldown;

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
              if (runtime.invulnTimer <= 0) {
                const perfect =
                  runtime.isBlocking && performance.now() - runtime.blockStartTime < 280;
                state.takePlayerDamage(enemy.damage, runtime.isBlocking, perfect);
                runtime.invulnTimer = 0.55;
                if (perfect) {
                  enemy.stunTimer = 1.25;
                  spawnParticles(enemy.x, enemy.height * 0.6, enemy.z, '#38bdf8', 12, 4.5, 0.14);
                }
              }
            }
          }
        } else if (enemy.state === 'chase') {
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
            const keepDistance = enemy.kind === 'dark_mage' && distToPlayer < 6.0 && canSee;

            // Throttled staggered BFS path target refresh (~3.5Hz per enemy instead of 60Hz!)
            let cached = pathCacheRef.current.get(enemy.id);
            if (!cached || t >= cached.nextRefresh) {
              const nextTgt = canSee
                ? { x: runtime.px, z: runtime.pz }
                : getNextPathTarget(
                    dungeon,
                    runtime.doors,
                    enemy.x,
                    enemy.z,
                    runtime.px,
                    runtime.pz
                  );
              cached = {
                x: nextTgt.x,
                z: nextTgt.z,
                nextRefresh: t + 0.26 + (enemy.animSeed % 0.14),
              };
              pathCacheRef.current.set(enemy.id, cached);
            }

            const tdx = cached.x - enemy.x;
            const tdz = cached.z - enemy.z;
            const tLen = Math.hypot(tdx, tdz) || 1;
            const moveSign = keepDistance ? -0.65 : 1;

            let sepX = 0;
            let sepZ = 0;
            for (const other of runtime.enemies) {
              if (other === enemy || other.state === 'dead') continue;
              const sdx = enemy.x - other.x;
              const sdz = enemy.z - other.z;
              const minSep = enemy.radius + other.radius + 0.35;
              const sDistSq = sdx * sdx + sdz * sdz;
              if (sDistSq > 0.0001 && sDistSq < minSep * minSep) {
                const sDist = Math.sqrt(sDistSq);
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

            const desiredRot = Math.atan2(dxPlayer, dzPlayer);
            let diff = desiredRot - enemy.rotY;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            enemy.rotY += diff * Math.min(1, dt * 8);
          }
        }
      }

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

      if (windupRing) {
        windupRing.visible = enemy.isWindingUp;
        if (enemy.isWindingUp) {
          const s = 1 + Math.sin(t * 24) * 0.12;
          windupRing.scale.set(s, s, 1);
        }
      }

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
