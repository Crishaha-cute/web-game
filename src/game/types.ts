export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'inventory'
  | 'levelup'
  | 'gameover'
  | 'victory_floor';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export type ItemCategory = 'weapon' | 'armor' | 'artifact' | 'consumable' | 'key';

export type WeaponStyle = 'sword' | 'greatsword' | 'axe' | 'dagger' | 'staff';

export interface ItemStats {
  attack?: number;
  defense?: number;
  maxHp?: number;
  speed?: number; // additive multiplier e.g. 0.08 = +8%
  critChance?: number; // 0-1 additive e.g. 0.1 = +10%
  attackSpeed?: number; // additive multiplier e.g. 0.15 = +15% faster
  range?: number; // melee/spell reach
  healAmount?: number;
  lifesteal?: number; // HP per hit
}

export interface GameItem {
  id: string;
  name: string;
  category: ItemCategory;
  rarity: Rarity;
  weaponStyle?: WeaponStyle;
  description: string;
  stats: ItemStats;
  value: number;
  color: string;
  accentColor: string;
  floorFound: number;
}

export interface UpgradeOption {
  id: string;
  title: string;
  subtitle: string;
  statLabel: string;
  kind: 'attack' | 'maxHp' | 'speed' | 'defense' | 'crit' | 'attackSpeed';
  value: number;
}

export type EnemyKind =
  | 'slime'
  | 'skeleton'
  | 'goblin'
  | 'dark_mage'
  | 'guardian'
  | 'boss';

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  name: string;
  title?: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  rotY: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  detectionRange: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  windupTimer: number;
  isWindingUp: boolean;
  hitFlash: number;
  stunTimer: number;
  knockbackX: number;
  knockbackZ: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'dead';
  deathTimer: number;
  xpReward: number;
  goldReward: number;
  radius: number;
  height: number;
  phase: 1 | 2;
  specialTimer: number;
  roomId: number;
  isBoss: boolean;
  animSeed: number;
}

export interface ProjectileEntity {
  id: string;
  fromPlayer: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface ShockwaveEntity {
  id: string;
  x: number;
  z: number;
  radius: number;
  maxRadius: number;
  speed: number;
  damage: number;
  hitPlayer: boolean;
  color: string;
}

export interface WorldLoot {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: 'coin' | 'item';
  goldAmount?: number;
  item?: GameItem;
  collected: boolean;
  spawnTime: number;
}

export interface ChestProp {
  id: string;
  x: number;
  z: number;
  rotY: number;
  rarity: Rarity;
  locked: boolean;
  opened: boolean;
  openProgress: number;
  roomId: number;
}

export interface DoorProp {
  id: string;
  gridX: number;
  gridZ: number;
  x: number;
  z: number;
  orientation: 'ns' | 'ew';
  locked: boolean;
  isOpen: boolean;
  openProgress: number;
}

export interface TrapProp {
  id: string;
  x: number;
  z: number;
  phaseOffset: number;
  active: boolean;
  damage: number;
}

export interface ShrineProp {
  id: string;
  x: number;
  z: number;
  used: boolean;
  healAmount: number;
}

export interface TorchProp {
  id: string;
  x: number;
  y: number;
  z: number;
  wallDir: 'n' | 's' | 'e' | 'w';
  color: string;
}

export interface CrystalProp {
  id: string;
  x: number;
  z: number;
  scale: number;
  rotY: number;
  color: string;
}

export interface PillarProp {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface ArchProp {
  id: string;
  x: number;
  z: number;
  orientation: 'ns' | 'ew';
}

export type RoomType = 'entrance' | 'combat' | 'treasure' | 'shrine' | 'boss' | 'exit';

export interface DungeonRoom {
  id: number;
  gx: number;
  gz: number;
  gw: number;
  gh: number;
  centerX: number;
  centerZ: number;
  type: RoomType;
  discovered: boolean;
}

export interface DungeonData {
  floor: number;
  seed: number;
  isBossFloor: boolean;
  gridWidth: number;
  gridHeight: number;
  cellSize: number;
  wallHeight: number;
  // 0 = solid void/wall, 1 = room floor, 2 = corridor floor
  grid: Uint8Array;
  rooms: DungeonRoom[];
  spawnPos: { x: number; z: number; yaw: number };
  exitPos: { x: number; z: number; roomId: number };
  pillars: PillarProp[];
  arches: ArchProp[];
  torches: TorchProp[];
  crystals: CrystalProp[];
  doors: DoorProp[];
  chests: ChestProp[];
  traps: TrapProp[];
  shrines: ShrineProp[];
  initialEnemies: EnemyEntity[];
  initialLoot: WorldLoot[];
}

export interface FloatingDamage {
  id: string;
  amount: number;
  text?: string;
  isCrit: boolean;
  isPlayerHit: boolean;
  isHeal?: boolean;
  screenX: number; // percentage 0-100
  screenY: number; // percentage 0-100
  createdAt: number;
}

export interface ToastNotice {
  id: string;
  message: string;
  accent?: string;
  createdAt: number;
}

export interface PersistentProgress {
  bestFloor: number;
  highestLevel: number;
  totalKills: number;
  totalBossesSlain: number;
  totalGold: number;
  runsPlayed: number;
  muted: boolean;
  lowQuality?: boolean;
}

export interface InteractPrompt {
  id: string;
  kind: 'chest' | 'door' | 'loot' | 'exit' | 'shrine';
  label: string;
  sublabel?: string;
  locked?: boolean;
}
