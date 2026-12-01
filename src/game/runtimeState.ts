import {
  ChestProp,
  DoorProp,
  DungeonData,
  EnemyEntity,
  ProjectileEntity,
  ShockwaveEntity,
  ShrineProp,
  TrapProp,
  WorldLoot,
} from './types';

export interface ParticleBurst {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface CombatAttackEvent {
  time: number;
  originX: number;
  originY: number;
  originZ: number;
  dirX: number;
  dirY: number;
  dirZ: number;
  range: number;
  isStaff: boolean;
  damage: number;
  isCrit: boolean;
  lifesteal: number;
  accentColor: string;
}

// Mutable high-frequency 60fps simulation state (intentionally outside React state)
export const runtime = {
  // Player kinematics
  px: 0,
  py: 0,
  pz: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  yaw: 0,
  pitch: 0,
  grounded: true,
  moveBob: 0,
  stepAccum: 0,

  // Stamina & Combat states
  stamina: 100,
  maxStamina: 100,
  staminaRegenDelay: 0,
  invulnTimer: 0,
  dodgeTimer: 0,
  dodgeDirX: 0,
  dodgeDirZ: 0,
  isSprinting: false,
  isBlocking: false,
  blockStartTime: 0,

  // Weapon swing animation
  attackCooldown: 0,
  attackAnim: 0, // 0..1 progress
  attackDuration: 0.36,
  attackCombo: 0,
  pendingAttack: null as CombatAttackEvent | null,

  // Game feel: hitstop & camera shake
  hitstopTimer: 0,
  shakeTrauma: 0,

  // Dynamic world entities for active floor
  enemies: [] as EnemyEntity[],
  projectiles: [] as ProjectileEntity[],
  shockwaves: [] as ShockwaveEntity[],
  loot: [] as WorldLoot[],
  chests: [] as ChestProp[],
  doors: [] as DoorProp[],
  traps: [] as TrapProp[],
  shrines: [] as ShrineProp[],
  particles: [] as ParticleBurst[],

  // Minimap fog of war (1 = explored)
  explored: new Uint8Array(1),
  gridWidth: 1,
  gridHeight: 1,

  // Version counters to notify lightweight R3F structural mounts only when items are added/removed
  lootVersion: 0,
  enemyVersion: 0,
  exitUnlocked: false,
  interactRequested: false,

  // Input state (desktop + mobile touch unified)
  keysHeld: new Set<string>(),
  joyX: 0, // -1 (left) .. +1 (right)
  joyY: 0, // -1 (backward) .. +1 (forward)
  joySprint: false,
  touchAttackHeld: false,
  attackRequested: false,
  jumpRequested: false,
  dodgeRequested: false,
};

export function resetTouchInputs() {
  runtime.joyX = 0;
  runtime.joyY = 0;
  runtime.joySprint = false;
  runtime.touchAttackHeld = false;
  runtime.attackRequested = false;
  runtime.jumpRequested = false;
  runtime.dodgeRequested = false;
  runtime.isBlocking = false;
}

export function resetRuntimeForDungeon(dungeon: DungeonData) {
  runtime.px = dungeon.spawnPos.x;
  runtime.py = 0;
  runtime.pz = dungeon.spawnPos.z;
  runtime.vx = 0;
  runtime.vy = 0;
  runtime.vz = 0;
  runtime.yaw = dungeon.spawnPos.yaw;
  runtime.pitch = -0.04;
  runtime.grounded = true;
  runtime.moveBob = 0;
  runtime.stepAccum = 0;
  runtime.stamina = runtime.maxStamina;
  runtime.staminaRegenDelay = 0;
  runtime.invulnTimer = 0.6;
  runtime.dodgeTimer = 0;
  runtime.isBlocking = false;
  runtime.isSprinting = false;
  runtime.attackCooldown = 0;
  runtime.attackAnim = 0;
  runtime.pendingAttack = null;
  runtime.hitstopTimer = 0;
  runtime.shakeTrauma = 0;
  runtime.interactRequested = false;
  resetTouchInputs();

  // Clone mutable floor entities
  runtime.enemies = dungeon.initialEnemies.map((e) => ({ ...e }));
  runtime.loot = dungeon.initialLoot.map((l) => ({ ...l }));
  runtime.chests = dungeon.chests.map((c) => ({ ...c }));
  runtime.doors = dungeon.doors.map((d) => ({ ...d }));
  runtime.traps = dungeon.traps.map((t) => ({ ...t }));
  runtime.shrines = dungeon.shrines.map((s) => ({ ...s }));
  runtime.projectiles = [];
  runtime.shockwaves = [];
  runtime.particles = [];

  runtime.gridWidth = dungeon.gridWidth;
  runtime.gridHeight = dungeon.gridHeight;
  runtime.explored = new Uint8Array(dungeon.gridWidth * dungeon.gridHeight);
  runtime.exitUnlocked = !dungeon.isBossFloor;
  runtime.lootVersion++;
  runtime.enemyVersion++;
}

export function spawnParticles(
  x: number,
  y: number,
  z: number,
  color: string,
  count = 12,
  speed = 4.2,
  size = 0.14
) {
  for (let i = 0; i < count; i++) {
    if (runtime.particles.length >= 220) {
      runtime.particles.shift();
    }
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.7;
    const spd = speed * (0.4 + Math.random() * 0.85);
    runtime.particles.push({
      x,
      y,
      z,
      vx: Math.sin(phi) * Math.cos(theta) * spd,
      vy: Math.cos(phi) * spd + 1.2,
      vz: Math.sin(phi) * Math.sin(theta) * spd,
      color,
      size: size * (0.7 + Math.random() * 0.6),
      life: 0.35 + Math.random() * 0.35,
      maxLife: 0.7,
    });
  }
}

export function markExploredAround(wx: number, wz: number, cellSize: number, radiusCells = 3) {
  const gx = Math.floor(wx / cellSize);
  const gz = Math.floor(wz / cellSize);
  for (let dz = -radiusCells; dz <= radiusCells; dz++) {
    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      if (dx * dx + dz * dz > radiusCells * radiusCells + 1) continue;
      const nx = gx + dx;
      const nz = gz + dz;
      if (nx >= 0 && nx < runtime.gridWidth && nz >= 0 && nz < runtime.gridHeight) {
        runtime.explored[nz * runtime.gridWidth + nx] = 1;
      }
    }
  }
}
