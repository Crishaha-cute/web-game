import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { DungeonData, InteractPrompt } from '../../game/types';
import { markExploredAround, resetTouchInputs, runtime, spawnParticles } from '../../game/runtimeState';
import { useGameStore } from '../../game/store';
import { resolveCircleDungeonCollision } from '../../game/dungeonGenerator';
import { audio } from '../../game/audio';
import { createHealthPotion, generateProceduralItem, RARITY_CONFIG } from '../../game/items';

interface PlayerControllerProps {
  dungeon: DungeonData;
}

const EYE_HEIGHT = 1.68;
const PLAYER_RADIUS = 0.48;
const GRAVITY = -22;

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _lookDir = new THREE.Vector3();
const _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');

function executeAttack() {
  const state = useGameStore.getState();
  if (state.phase !== 'playing') return;
  if (runtime.attackCooldown > 0) return;

  const stats = state.getComputedStats();
  const weapon = state.equippedWeapon;
  const isStaff = weapon.weaponStyle === 'staff';
  const isHeavy = weapon.weaponStyle === 'axe' || weapon.weaponStyle === 'greatsword';

  const baseDuration = isHeavy ? 0.5 : weapon.weaponStyle === 'dagger' ? 0.28 : 0.36;
  const duration = Math.max(0.2, baseDuration / stats.attackSpeed);

  runtime.attackDuration = duration;
  runtime.attackCooldown = duration;
  runtime.attackAnim = 1.0;
  runtime.attackCombo = (runtime.attackCombo + 1) % 2;

  const isCrit = Math.random() < stats.critChance;
  const variance = 0.9 + Math.random() * 0.2;
  const dmg = Math.max(1, Math.round(stats.attack * variance * (isCrit ? 1.75 : 1.0)));

  _camEuler.set(runtime.pitch, runtime.yaw, 0, 'YXZ');
  _lookDir.set(0, 0, -1).applyEuler(_camEuler).normalize();

  runtime.pendingAttack = {
    time: performance.now(),
    originX: runtime.px,
    originY: runtime.py + EYE_HEIGHT,
    originZ: runtime.pz,
    dirX: _lookDir.x,
    dirY: _lookDir.y,
    dirZ: _lookDir.z,
    range: stats.range,
    isStaff,
    damage: dmg,
    isCrit,
    lifesteal: stats.lifesteal,
    accentColor: weapon.accentColor || '#38bdf8',
  };

  if (isStaff) {
    audio.playSpellCast(true);
  } else {
    audio.playSwing(isHeavy);
  }
}

function executeJump() {
  if (!runtime.grounded) return;
  runtime.vy = 7.4;
  runtime.grounded = false;
}

function executeDodge(allowStationaryForward: boolean): boolean {
  if (runtime.dodgeTimer > 0 || runtime.stamina < 24) return false;

  const moveW = runtime.keysHeld.has('KeyW') || runtime.keysHeld.has('ArrowUp');
  const moveS = runtime.keysHeld.has('KeyS') || runtime.keysHeld.has('ArrowDown');
  const moveA = runtime.keysHeld.has('KeyA') || runtime.keysHeld.has('ArrowLeft');
  const moveD = runtime.keysHeld.has('KeyD') || runtime.keysHeld.has('ArrowRight');
  const hasKeyMove = moveW || moveS || moveA || moveD;
  const hasJoyMove = Math.hypot(runtime.joyX, runtime.joyY) > 0.15;

  if (!hasKeyMove && !hasJoyMove && !allowStationaryForward) return false;

  _forward.set(-Math.sin(runtime.yaw), 0, -Math.cos(runtime.yaw));
  _right.set(Math.cos(runtime.yaw), 0, -Math.sin(runtime.yaw));

  let dx = 0;
  let dz = 0;
  if (hasKeyMove) {
    if (moveW) {
      dx += _forward.x;
      dz += _forward.z;
    }
    if (moveS) {
      dx -= _forward.x;
      dz -= _forward.z;
    }
    if (moveD) {
      dx += _right.x;
      dz += _right.z;
    }
    if (moveA) {
      dx -= _right.x;
      dz -= _right.z;
    }
  } else if (hasJoyMove) {
    dx = _forward.x * runtime.joyY + _right.x * runtime.joyX;
    dz = _forward.z * runtime.joyY + _right.z * runtime.joyX;
  } else {
    dx = _forward.x;
    dz = _forward.z;
  }

  const len = Math.hypot(dx, dz) || 1;
  runtime.dodgeDirX = dx / len;
  runtime.dodgeDirZ = dz / len;
  runtime.dodgeTimer = 0.26;
  runtime.invulnTimer = Math.max(runtime.invulnTimer, 0.34);
  runtime.stamina = Math.max(0, runtime.stamina - 24);
  runtime.staminaRegenDelay = 0.55;
  audio.playDodge();
  return true;
}

export function PlayerController({ dungeon }: PlayerControllerProps) {
  const { camera, gl } = useThree();
  const dragLookRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const lastTouchTimeRef = useRef(0);
  const hudSyncAccumRef = useRef(0);
  const trapCooldownRef = useRef(0);
  const lastExploredCellRef = useRef(-1);

  // Input & Pointer-Lock listeners
  useEffect(() => {
    const canvas = gl.domElement;

    const requestLock = () => {
      const phase = useGameStore.getState().phase;
      if (phase !== 'playing') return;
      audio.unlock();
      if (document.pointerLockElement !== canvas) {
        canvas.requestPointerLock?.();
      }
    };

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === canvas;
      useGameStore.getState().setPointerLocked(locked);
      if (!locked) {
        runtime.isBlocking = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      const state = useGameStore.getState();
      if (state.phase !== 'playing') return;

      if (document.pointerLockElement === canvas) {
        const sens = 0.0022;
        runtime.yaw -= e.movementX * sens;
        runtime.pitch = THREE.MathUtils.clamp(
          runtime.pitch - e.movementY * sens,
          -Math.PI * 0.45,
          Math.PI * 0.45
        );
      } else if (dragLookRef.current) {
        const dx = e.clientX - lastMouseRef.current.x;
        const dy = e.clientY - lastMouseRef.current.y;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
        const sens = 0.0045;
        runtime.yaw -= dx * sens;
        runtime.pitch = THREE.MathUtils.clamp(
          runtime.pitch - dy * sens,
          -Math.PI * 0.45,
          Math.PI * 0.45
        );
      }
    };

    const onTouchStartPassive = () => {
      lastTouchTimeRef.current = performance.now();
    };

    const onMouseDown = (e: MouseEvent) => {
      // Ignore synthetic mouse events fired after mobile touch interactions
      if (performance.now() - lastTouchTimeRef.current < 550) return;

      const state = useGameStore.getState();
      if (state.phase !== 'playing') return;
      audio.unlock();

      if (e.button === 0) {
        if (document.pointerLockElement !== canvas) {
          requestLock();
          dragLookRef.current = true;
          lastMouseRef.current = { x: e.clientX, y: e.clientY };
        }
        executeAttack();
      } else if (e.button === 2) {
        runtime.isBlocking = true;
        runtime.blockStartTime = performance.now();
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        dragLookRef.current = false;
      } else if (e.button === 2) {
        runtime.isBlocking = false;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (useGameStore.getState().phase === 'playing') {
        e.preventDefault();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const state = useGameStore.getState();

      // Title screen quick-start with Enter or Space
      if (state.phase === 'title' && (code === 'Enter' || code === 'Space')) {
        e.preventDefault();
        state.startNewRun();
        return;
      }

      if (code === 'KeyM') {
        state.toggleMute();
        return;
      }

      if (code === 'KeyI' || code === 'Tab') {
        if (state.phase === 'playing' || state.phase === 'inventory') {
          e.preventDefault();
          state.toggleInventory();
        }
        return;
      }

      if (code === 'Escape') {
        if (state.phase === 'playing') {
          state.setPhase('paused');
        } else if (state.phase === 'paused' || state.phase === 'inventory') {
          state.setPhase('playing');
        }
        return;
      }

      if (state.phase !== 'playing') return;

      if (code === 'KeyV') {
        state.toggleThirdPerson();
        return;
      }

      if (code === 'KeyQ' || code === 'Digit1') {
        state.useConsumable();
        return;
      }

      if (code === 'KeyE') {
        runtime.interactRequested = true;
        return;
      }

      if (code === 'Space') {
        e.preventDefault();
        // Directional Dodge Dash if moving + enough stamina, else vertical Jump
        if (!executeDodge(false)) {
          executeJump();
        }
        return;
      }

      // Keyboard fallback attack with F for trackpad convenience
      if (code === 'KeyF') {
        executeAttack();
      }

      runtime.keysHeld.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      runtime.keysHeld.delete(e.code);
    };

    const onBlur = () => {
      runtime.keysHeld.clear();
      resetTouchInputs();
      dragLookRef.current = false;
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        onBlur();
      }
    };

    window.addEventListener('touchstart', onTouchStartPassive, { passive: true });
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('touchstart', onTouchStartPassive);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [gl]);

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const state = useGameStore.getState();

    // Title Screen: atmospheric live 3D camera sweep through the entrance chamber
    if (state.phase === 'title') {
      const t = clock.getElapsedTime();
      const room = dungeon.rooms[0];
      const orbitR = 3.2;
      const cx = room.centerX + Math.cos(t * 0.22) * orbitR;
      const cz = room.centerZ + Math.sin(t * 0.22) * orbitR;
      const cy = 2.15 + Math.sin(t * 0.45) * 0.25;
      camera.position.set(cx, cy, cz);
      camera.lookAt(
        room.centerX + Math.sin(t * 0.18) * 1.4,
        1.45,
        room.centerZ + Math.cos(t * 0.18) * 1.4
      );
      runtime.px = room.centerX;
      runtime.pz = room.centerZ;
      return;
    }

    if (state.phase !== 'playing') {
      runtime.keysHeld.clear();
      return;
    }

    // Hitstop freeze frames for punchy combat feel
    if (runtime.hitstopTimer > 0) {
      runtime.hitstopTimer = Math.max(0, runtime.hitstopTimer - dt);
      return;
    }

    const stats = state.getComputedStats();

    // Decay timers
    if (runtime.invulnTimer > 0) runtime.invulnTimer = Math.max(0, runtime.invulnTimer - dt);
    if (runtime.attackCooldown > 0) runtime.attackCooldown = Math.max(0, runtime.attackCooldown - dt);
    if (runtime.attackAnim > 0) {
      runtime.attackAnim = Math.max(0, runtime.attackAnim - dt / runtime.attackDuration);
    }
    if (runtime.shakeTrauma > 0) runtime.shakeTrauma = Math.max(0, runtime.shakeTrauma - dt * 2.6);
    if (trapCooldownRef.current > 0) trapCooldownRef.current -= dt;

    // Process queued mobile touch combat/movement triggers using the exact shared systems
    if (runtime.attackRequested || runtime.touchAttackHeld) {
      runtime.attackRequested = false;
      executeAttack();
    }
    if (runtime.jumpRequested) {
      runtime.jumpRequested = false;
      executeJump();
    }
    if (runtime.dodgeRequested) {
      runtime.dodgeRequested = false;
      executeDodge(true);
    }

    // Movement input (Desktop WASD + Mobile Virtual Joystick unified)
    const moveW = runtime.keysHeld.has('KeyW') || runtime.keysHeld.has('ArrowUp');
    const moveS = runtime.keysHeld.has('KeyS') || runtime.keysHeld.has('ArrowDown');
    const moveA = runtime.keysHeld.has('KeyA') || runtime.keysHeld.has('ArrowLeft');
    const moveD = runtime.keysHeld.has('KeyD') || runtime.keysHeld.has('ArrowRight');
    const hasKeyMove = moveW || moveS || moveA || moveD;
    const wantSprint =
      runtime.keysHeld.has('ShiftLeft') || runtime.keysHeld.has('ShiftRight') || runtime.joySprint;

    _forward.set(-Math.sin(runtime.yaw), 0, -Math.cos(runtime.yaw));
    _right.set(Math.cos(runtime.yaw), 0, -Math.sin(runtime.yaw));

    let wishX = 0;
    let wishZ = 0;
    let wishMag = 0;

    if (hasKeyMove) {
      if (moveW) {
        wishX += _forward.x;
        wishZ += _forward.z;
      }
      if (moveS) {
        wishX -= _forward.x;
        wishZ -= _forward.z;
      }
      if (moveD) {
        wishX += _right.x;
        wishZ += _right.z;
      }
      if (moveA) {
        wishX -= _right.x;
        wishZ -= _right.z;
      }
      const keyLen = Math.hypot(wishX, wishZ);
      if (keyLen > 0.001) {
        wishX /= keyLen;
        wishZ /= keyLen;
        wishMag = 1;
      }
    } else {
      const joyMag = Math.hypot(runtime.joyX, runtime.joyY);
      if (joyMag > 0.01) {
        const clampedMag = Math.min(1, joyMag);
        const nx = runtime.joyX / joyMag;
        const ny = runtime.joyY / joyMag;
        wishX = (_forward.x * ny + _right.x * nx) * clampedMag;
        wishZ = (_forward.z * ny + _right.z * nx) * clampedMag;
        wishMag = clampedMag;
      }
    }

    // Sprint stamina logic
    const isMoving = wishMag > 0.01;
    const canSprint = wantSprint && isMoving && !runtime.isBlocking && runtime.stamina > 2;
    runtime.isSprinting = canSprint;

    if (canSprint) {
      runtime.stamina = Math.max(0, runtime.stamina - 22 * dt);
      runtime.staminaRegenDelay = 0.45;
    } else if (runtime.staminaRegenDelay > 0) {
      runtime.staminaRegenDelay -= dt;
    } else {
      runtime.stamina = Math.min(runtime.maxStamina, runtime.stamina + 26 * stats.moveSpeed * dt);
    }

    // Horizontal velocity (dodge dash or accelerated walk/sprint)
    if (runtime.dodgeTimer > 0) {
      runtime.dodgeTimer -= dt;
      const dashSpeed = 13.5 * stats.moveSpeed;
      runtime.vx = runtime.dodgeDirX * dashSpeed;
      runtime.vz = runtime.dodgeDirZ * dashSpeed;
    } else {
      const baseSpeed = 5.6 * stats.moveSpeed;
      const speedMult = canSprint ? 1.48 : runtime.isBlocking ? 0.58 : 1.0;
      const targetVx = wishX * baseSpeed * speedMult;
      const targetVz = wishZ * baseSpeed * speedMult;
      const accel = isMoving ? 15 : 18;
      runtime.vx = THREE.MathUtils.damp(runtime.vx, targetVx, accel, dt);
      runtime.vz = THREE.MathUtils.damp(runtime.vz, targetVz, accel, dt);
      if (!isMoving && Math.hypot(runtime.vx, runtime.vz) < 0.04) {
        runtime.vx = 0;
        runtime.vz = 0;
      }
    }

    // Vertical gravity & jump
    runtime.vy += GRAVITY * dt;
    runtime.py += runtime.vy * dt;
    if (runtime.py <= 0) {
      runtime.py = 0;
      runtime.vy = 0;
      runtime.grounded = true;
    }

    // Apply movement & resolve wall/pillar/door collisions
    const nextX = runtime.px + runtime.vx * dt;
    const nextZ = runtime.pz + runtime.vz * dt;
    const resolved = resolveCircleDungeonCollision(
      dungeon,
      runtime.doors,
      nextX,
      nextZ,
      PLAYER_RADIUS
    );
    runtime.px = resolved.x;
    runtime.pz = resolved.z;

    // Mark minimap fog of war explored only when player changes grid cell
    const cellGx = Math.floor(runtime.px / dungeon.cellSize);
    const cellGz = Math.floor(runtime.pz / dungeon.cellSize);
    const cellKey = cellGz * 1000 + cellGx + dungeon.seed * 0.0001;
    if (lastExploredCellRef.current !== cellKey) {
      lastExploredCellRef.current = cellKey;
      markExploredAround(runtime.px, runtime.pz, dungeon.cellSize, 3);
    }

    // Footsteps & head bob
    const horizSpeed = Math.hypot(runtime.vx, runtime.vz);
    if (runtime.grounded && horizSpeed > 0.6 && runtime.dodgeTimer <= 0) {
      const bobRate = canSprint ? 13.5 : 9.4;
      runtime.moveBob += dt * bobRate;
      runtime.stepAccum += dt * horizSpeed;
      if (runtime.stepAccum > (canSprint ? 2.4 : 2.1)) {
        runtime.stepAccum = 0;
        audio.playFootstep(canSprint);
      }
    }

    // Floor Spike Trap damage check
    if (runtime.py < 0.45 && runtime.invulnTimer <= 0 && trapCooldownRef.current <= 0) {
      for (const trap of runtime.traps) {
        if (!trap.active) continue;
        const dist = Math.hypot(runtime.px - trap.x, runtime.pz - trap.z);
        if (dist < 0.92) {
          trapCooldownRef.current = 0.85;
          runtime.invulnTimer = 0.6;
          state.takePlayerDamage(trap.damage, false, false);
          spawnParticles(runtime.px, 0.35, runtime.pz, '#ef4444', 10, 3.5, 0.12);
          break;
        }
      }
    }

    // Auto-collect nearby coins
    for (const drop of runtime.loot) {
      if (drop.collected || drop.kind !== 'coin') continue;
      const dist = Math.hypot(runtime.px - drop.x, runtime.pz - drop.z);
      if (dist < 1.65) {
        drop.collected = true;
        runtime.lootVersion++;
        const amt = drop.goldAmount ?? 12;
        state.addGold(amt);
        audio.playCoin();
        spawnParticles(drop.x, 0.5, drop.z, '#fbbf24', 8, 3.0, 0.1);
        state.pushToast(`+${amt} Gold`, '#fbbf24');
      }
    }

    // Find closest interactive object for [E] prompt
    let bestPrompt: InteractPrompt | null = null;
    let bestDist = 3.2;
    let bestAction: (() => void) | null = null;

    // Check Doors
    for (const door of runtime.doors) {
      const d = Math.hypot(runtime.px - door.x, runtime.pz - door.z);
      if (d < bestDist) {
        bestDist = d;
        const hasKey = state.getKeyCount() > 0;
        bestPrompt = {
          id: door.id,
          kind: 'door',
          label: door.locked
            ? hasKey
              ? 'Unlock Vault Door (Uses Key)'
              : 'Locked Vault Door (Requires Key)'
            : door.isOpen
              ? 'Close Door'
              : 'Open Door',
          locked: door.locked && !hasKey,
        };
        bestAction = () => {
          if (door.locked) {
            if (state.consumeKey()) {
              door.locked = false;
              door.isOpen = true;
              audio.playDoor();
              spawnParticles(door.x, 1.6, door.z, '#fbbf24', 16, 3.5, 0.14);
              state.pushToast('Unlocked Ancient Vault Door', '#fbbf24');
            } else {
              state.pushToast('You need an Ancient Vault Key to open this door', '#f87171');
            }
          } else {
            door.isOpen = !door.isOpen;
            audio.playDoor();
          }
        };
      }
    }

    // Check Chests
    for (const chest of runtime.chests) {
      if (chest.opened) continue;
      const d = Math.hypot(runtime.px - chest.x, runtime.pz - chest.z);
      if (d < bestDist) {
        bestDist = d;
        const rLabel = RARITY_CONFIG[chest.rarity].label;
        bestPrompt = {
          id: chest.id,
          kind: 'chest',
          label: `Open ${rLabel} Chest`,
        };
        bestAction = () => {
          chest.opened = true;
          audio.playLootPickup(chest.rarity === 'rare' || chest.rarity === 'epic' || chest.rarity === 'legendary');
          const glow = RARITY_CONFIG[chest.rarity].glow;
          spawnParticles(chest.x, 0.9, chest.z, glow, 22, 4.5, 0.16);

          // Spawn guaranteed gear + gold + chance for potion
          const item = generateProceduralItem(dungeon.floor, 'chest', undefined, chest.rarity);
          const goldAmt = 20 + dungeon.floor * 15;
          state.addGold(goldAmt);
          state.addItemToInventory(item);

          if (Math.random() < 0.65) {
            const pot = createHealthPotion(dungeon.floor);
            state.addItemToInventory(pot);
          }
          state.pushToast(`Chest opened: +${goldAmt} Gold & ${item.name}`, glow);
        };
      }
    }

    // Check World Loot Items
    for (const drop of runtime.loot) {
      if (drop.collected || drop.kind !== 'item' || !drop.item) continue;
      const d = Math.hypot(runtime.px - drop.x, runtime.pz - drop.z);
      if (d < bestDist) {
        bestDist = d;
        const item = drop.item;
        bestPrompt = {
          id: drop.id,
          kind: 'loot',
          label: `Take ${item.name}`,
          sublabel: RARITY_CONFIG[item.rarity].label,
        };
        bestAction = () => {
          drop.collected = true;
          runtime.lootVersion++;
          audio.playLootPickup(item.rarity === 'rare' || item.rarity === 'epic' || item.rarity === 'legendary');
          spawnParticles(drop.x, 0.6, drop.z, RARITY_CONFIG[item.rarity].glow, 14, 3.4, 0.12);
          state.addItemToInventory(item);
        };
      }
    }

    // Check Arcane Healing Shrines
    for (const shrine of runtime.shrines) {
      if (shrine.used) continue;
      const d = Math.hypot(runtime.px - shrine.x, runtime.pz - shrine.z);
      if (d < bestDist + 0.4) {
        bestDist = d;
        bestPrompt = {
          id: shrine.id,
          kind: 'shrine',
          label: 'Drink from Arcane Shrine',
          sublabel: `Restores +${shrine.healAmount} HP`,
        };
        bestAction = () => {
          shrine.used = true;
          state.healPlayer(shrine.healAmount);
          spawnParticles(shrine.x, 1.4, shrine.z, '#38bdf8', 24, 4.2, 0.14);
          state.pushToast('Arcane Shrine restored your vitality', '#38bdf8');
        };
      }
    }

    // Check Dungeon Exit Portal
    const exitDist = Math.hypot(runtime.px - dungeon.exitPos.x, runtime.pz - dungeon.exitPos.z);
    if (exitDist < bestDist + 0.5) {
      const unlocked = state.exitUnlocked;
      bestPrompt = {
        id: 'dungeon_exit',
        kind: 'exit',
        label: unlocked
          ? `Descend to Floor ${dungeon.floor + 1}`
          : 'Portal Sealed — Defeat Floor Boss',
        locked: !unlocked,
      };
      bestAction = () => {
        if (unlocked) {
          state.descendNextFloor();
        } else {
          state.pushToast('Defeat the Dungeon Boss to unseal the Exit Portal!', '#f87171');
        }
      };
    }

    state.setInteractPrompt(bestPrompt);

    if (runtime.interactRequested) {
      runtime.interactRequested = false;
      if (bestAction) {
        bestAction();
      }
    }

    // Update Camera position & orientation (First-Person or Optional Third-Person)
    const shakeAmt = runtime.shakeTrauma * runtime.shakeTrauma * 0.16;
    const shakeX = (Math.random() - 0.5) * shakeAmt;
    const shakeY = (Math.random() - 0.5) * shakeAmt;

    const headBobOffset =
      runtime.grounded && horizSpeed > 0.6 && !state.thirdPerson
        ? Math.sin(runtime.moveBob * 2) * 0.042
        : 0;

    if (state.thirdPerson) {
      // Smooth third-person over-shoulder camera with wall-clip clamp
      const camDist = 3.4;
      const idealX = runtime.px + Math.sin(runtime.yaw) * camDist;
      const idealZ = runtime.pz + Math.cos(runtime.yaw) * camDist;
      const safeCam = resolveCircleDungeonCollision(
        dungeon,
        runtime.doors,
        idealX,
        idealZ,
        0.35
      );
      camera.position.set(
        safeCam.x + shakeX,
        runtime.py + 2.35 - runtime.pitch * 0.9 + shakeY,
        safeCam.z
      );
      camera.lookAt(runtime.px, runtime.py + 1.45, runtime.pz);
    } else {
      camera.position.set(
        runtime.px + shakeX,
        runtime.py + EYE_HEIGHT + headBobOffset + shakeY,
        runtime.pz
      );
      _camEuler.set(runtime.pitch, runtime.yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(_camEuler);
    }

    // Dynamic FOV widening when sprinting or dodging
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = runtime.dodgeTimer > 0 ? 85 : canSprint ? 81 : 74;
      if (Math.abs(camera.fov - targetFov) > 0.1) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 10, dt);
        camera.updateProjectionMatrix();
      }
    }

    // Throttled HUD stamina sync (~15Hz)
    hudSyncAccumRef.current += dt;
    if (hudSyncAccumRef.current > 0.065) {
      hudSyncAccumRef.current = 0;
      state.syncHudVitals(runtime.stamina, runtime.maxStamina);
    }
  });

  return null;
}
