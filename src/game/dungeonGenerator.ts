import {
  ArchProp,
  ChestProp,
  CrystalProp,
  DoorProp,
  DungeonData,
  DungeonRoom,
  EnemyEntity,
  EnemyKind,
  PillarProp,
  RoomType,
  ShrineProp,
  TorchProp,
  TrapProp,
  WorldLoot,
} from './types';
import { createDungeonKey, createHealthPotion, generateProceduralItem } from './items';

export const CELL_SIZE = 4.0;
export const WALL_HEIGHT = 4.4;

function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const BOSS_ROSTER = [
  { name: 'Malakor', title: 'The Obsidian Warden' },
  { name: 'Vexis', title: 'Sovereign of the Hollow' },
  { name: 'Aetherion', title: 'Abyssal Runelord' },
  { name: 'Nyxaroth', title: 'Keeper of Floor Zero' },
];

let entityIdCounter = 1;
const uid = (prefix: string) => `${prefix}_${entityIdCounter++}`;

export function createEnemy(
  kind: EnemyKind,
  x: number,
  z: number,
  floor: number,
  roomId: number
): EnemyEntity {
  const scale = 1 + (floor - 1) * 0.28;

  if (kind === 'boss') {
    const bossIndex = Math.max(0, Math.floor(floor / 2) - 1) % BOSS_ROSTER.length;
    const bossMeta = BOSS_ROSTER[bossIndex];
    const maxHp = Math.round(280 * scale);
    return {
      id: uid('boss'),
      kind: 'boss',
      name: bossMeta.name,
      title: bossMeta.title,
      x,
      y: 0,
      z,
      vx: 0,
      vz: 0,
      rotY: 0,
      hp: maxHp,
      maxHp,
      damage: Math.round(22 * scale),
      speed: 3.1 + Math.min(1.4, floor * 0.14),
      detectionRange: 22,
      attackRange: 3.5,
      attackCooldown: 1.5,
      attackTimer: 1.0,
      windupTimer: 0,
      isWindingUp: false,
      hitFlash: 0,
      stunTimer: 0,
      knockbackX: 0,
      knockbackZ: 0,
      state: 'idle',
      deathTimer: 0,
      xpReward: Math.round(160 * scale),
      goldReward: Math.round(90 * scale),
      radius: 1.15,
      height: 3.4,
      phase: 1,
      specialTimer: 4.5,
      roomId,
      isBoss: true,
      animSeed: Math.random() * 10,
    };
  }

  const specs: Record<
    Exclude<EnemyKind, 'boss'>,
    {
      name: string;
      hp: number;
      dmg: number;
      spd: number;
      detect: number;
      range: number;
      cd: number;
      xp: number;
      gold: number;
      radius: number;
      height: number;
    }
  > = {
    slime: {
      name: 'Abyssal Slime',
      hp: 42,
      dmg: 9,
      spd: 2.2,
      detect: 13,
      range: 1.9,
      cd: 1.45,
      xp: 22,
      gold: 8,
      radius: 0.65,
      height: 1.1,
    },
    skeleton: {
      name: 'Crypt Skeleton',
      hp: 56,
      dmg: 14,
      spd: 3.1,
      detect: 15,
      range: 2.25,
      cd: 1.25,
      xp: 32,
      gold: 14,
      radius: 0.55,
      height: 1.95,
    },
    goblin: {
      name: 'Shadow Goblin',
      hp: 36,
      dmg: 11,
      spd: 4.5,
      detect: 16,
      range: 1.85,
      cd: 0.9,
      xp: 28,
      gold: 16,
      radius: 0.48,
      height: 1.35,
    },
    dark_mage: {
      name: 'Dark Mage',
      hp: 48,
      dmg: 15,
      spd: 2.4,
      detect: 18,
      range: 12.0,
      cd: 2.1,
      xp: 44,
      gold: 20,
      radius: 0.55,
      height: 2.05,
    },
    guardian: {
      name: 'Dungeon Guardian',
      hp: 120,
      dmg: 20,
      spd: 2.7,
      detect: 14,
      range: 2.75,
      cd: 1.65,
      xp: 75,
      gold: 36,
      radius: 0.8,
      height: 2.55,
    },
  };

  const s = specs[kind];
  const maxHp = Math.round(s.hp * scale);

  return {
    id: uid(kind),
    kind,
    name: s.name,
    x,
    y: 0,
    z,
    vx: 0,
    vz: 0,
    rotY: Math.random() * Math.PI * 2,
    hp: maxHp,
    maxHp,
    damage: Math.round(s.dmg * scale),
    speed: s.spd + Math.min(0.8, (floor - 1) * 0.1),
    detectionRange: s.detect,
    attackRange: s.range,
    attackCooldown: s.cd,
    attackTimer: 0.4 + Math.random() * 0.6,
    windupTimer: 0,
    isWindingUp: false,
    hitFlash: 0,
    stunTimer: 0,
    knockbackX: 0,
    knockbackZ: 0,
    state: 'idle',
    deathTimer: 0,
    xpReward: Math.round(s.xp * scale),
    goldReward: Math.round(s.gold * scale),
    radius: s.radius,
    height: s.height,
    phase: 1,
    specialTimer: 5,
    roomId,
    isBoss: false,
    animSeed: Math.random() * 10,
  };
}

export function generateDungeon(floor: number, customSeed?: number): DungeonData {
  const seed = customSeed ?? Math.floor(Math.random() * 1_000_000) + floor * 7919;
  const rand = createRng(seed);
  const isBossFloor = floor % 2 === 0;

  // Grid expands moderately on deeper floors while keeping crisp performance
  const gridWidth = Math.min(34, 22 + floor * 2);
  const gridHeight = Math.min(34, 22 + floor * 2);
  const targetRooms = Math.min(11, 6 + floor);

  const grid = new Uint8Array(gridWidth * gridHeight);
  const setCell = (x: number, z: number, v: number) => {
    if (x >= 1 && x < gridWidth - 1 && z >= 1 && z < gridHeight - 1) {
      grid[z * gridWidth + x] = v;
    }
  };
  const getCell = (x: number, z: number) => {
    if (x < 0 || x >= gridWidth || z < 0 || z >= gridHeight) return 0;
    return grid[z * gridWidth + x];
  };

  const rooms: DungeonRoom[] = [];

  const overlaps = (gx: number, gz: number, gw: number, gh: number) => {
    for (const r of rooms) {
      if (
        gx <= r.gx + r.gw + 1 &&
        gx + gw + 1 >= r.gx &&
        gz <= r.gz + r.gh + 1 &&
        gz + gh + 1 >= r.gz
      ) {
        return true;
      }
    }
    return false;
  };

  // Attempt to place rooms
  for (let attempt = 0; attempt < 180 && rooms.length < targetRooms; attempt++) {
    const isLarge = rooms.length === targetRooms - 1 && isBossFloor;
    const gw = isLarge ? 5 : 3 + Math.floor(rand() * 3); // 3..5 cells (12..20m)
    const gh = isLarge ? 5 : 3 + Math.floor(rand() * 3);
    const gx = 2 + Math.floor(rand() * (gridWidth - gw - 4));
    const gz = 2 + Math.floor(rand() * (gridHeight - gh - 4));

    if (!overlaps(gx, gz, gw, gh)) {
      const id = rooms.length;
      for (let z = gz; z < gz + gh; z++) {
        for (let x = gx; x < gx + gw; x++) {
          setCell(x, z, 1);
        }
      }
      rooms.push({
        id,
        gx,
        gz,
        gw,
        gh,
        centerX: (gx + gw / 2) * CELL_SIZE,
        centerZ: (gz + gh / 2) * CELL_SIZE,
        type: 'combat',
        discovered: id === 0,
      });
    }
  }

  // Fallback guarantee: ensure at least 4 rooms exist
  if (rooms.length < 4) {
    const fallbackCoords = [
      [2, 2, 4, 4],
      [10, 2, 4, 4],
      [2, 10, 4, 4],
      [10, 10, 5, 5],
    ];
    for (const [gx, gz, gw, gh] of fallbackCoords) {
      if (!overlaps(gx, gz, gw, gh) && gx + gw < gridWidth - 1 && gz + gh < gridHeight - 1) {
        for (let z = gz; z < gz + gh; z++) {
          for (let x = gx; x < gx + gw; x++) {
            setCell(x, z, 1);
          }
        }
        rooms.push({
          id: rooms.length,
          gx,
          gz,
          gw,
          gh,
          centerX: (gx + gw / 2) * CELL_SIZE,
          centerZ: (gz + gh / 2) * CELL_SIZE,
          type: 'combat',
          discovered: rooms.length === 0,
        });
      }
    }
  }

  // Assign room types: Entrance = room 0, Exit/Boss = farthest room from entrance
  rooms[0].type = 'entrance';
  let farthestIdx = rooms.length - 1;
  let maxDist = -1;
  for (let i = 1; i < rooms.length; i++) {
    const dx = rooms[i].centerX - rooms[0].centerX;
    const dz = rooms[i].centerZ - rooms[0].centerZ;
    const d = dx * dx + dz * dz;
    if (d > maxDist) {
      maxDist = d;
      farthestIdx = i;
    }
  }
  rooms[farthestIdx].type = isBossFloor ? 'boss' : 'exit';

  // Pick a Treasure Vault and a Shrine room from remaining combat rooms
  const middleRooms = rooms.filter((r) => r.type === 'combat');
  let treasureRoomId = -1;
  if (middleRooms.length >= 1) {
    middleRooms[0].type = 'treasure';
    treasureRoomId = middleRooms[0].id;
  }
  if (middleRooms.length >= 2) {
    middleRooms[1].type = 'shrine';
  }

  // Connect all rooms via Prim's MST so 100% of rooms are guaranteed reachable
  const connected = new Set<number>([0]);
  const edges: Array<[number, number]> = [];
  while (connected.size < rooms.length) {
    let bestA = 0;
    let bestB = 0;
    let bestDist = Infinity;
    for (const a of connected) {
      for (let b = 0; b < rooms.length; b++) {
        if (connected.has(b)) continue;
        const dx = rooms[a].centerX - rooms[b].centerX;
        const dz = rooms[a].centerZ - rooms[b].centerZ;
        const d = dx * dx + dz * dz;
        if (d < bestDist) {
          bestDist = d;
          bestA = a;
          bestB = b;
        }
      }
    }
    connected.add(bestB);
    edges.push([bestA, bestB]);
  }

  // Add 1-2 extra loops for roguelike exploration variety
  if (rooms.length >= 5) {
    const extraA = Math.floor(rand() * rooms.length);
    const extraB = (extraA + 2) % rooms.length;
    if (extraA !== extraB) edges.push([extraA, extraB]);
  }

  const carveCorridor = (a: DungeonRoom, b: DungeonRoom) => {
    let cx = Math.floor(a.gx + a.gw / 2);
    let cz = Math.floor(a.gz + a.gh / 2);
    const tx = Math.floor(b.gx + b.gw / 2);
    const tz = Math.floor(b.gz + b.gh / 2);

    const horizFirst = rand() > 0.5;
    const stepX = () => {
      while (cx !== tx) {
        if (getCell(cx, cz) === 0) setCell(cx, cz, 2);
        cx += cx < tx ? 1 : -1;
      }
    };
    const stepZ = () => {
      while (cz !== tz) {
        if (getCell(cx, cz) === 0) setCell(cx, cz, 2);
        cz += cz < tz ? 1 : -1;
      }
    };
    if (horizFirst) {
      stepX();
      stepZ();
    } else {
      stepZ();
      stepX();
    }
  };

  for (const [a, b] of edges) {
    carveCorridor(rooms[a], rooms[b]);
  }

  // Helper to check if a grid cell is a doorway (corridor touching a room with walls on the perpendicular sides)
  const doors: DoorProp[] = [];
  const arches: ArchProp[] = [];
  const usedDoorCells = new Set<string>();

  for (let z = 1; z < gridHeight - 1; z++) {
    for (let x = 1; x < gridWidth - 1; x++) {
      if (getCell(x, z) !== 2) continue;
      const n = getCell(x, z - 1);
      const s = getCell(x, z + 1);
      const e = getCell(x + 1, z);
      const w = getCell(x - 1, z);

      const key = `${x},${z}`;
      if (usedDoorCells.has(key)) continue;

      // North-South passage with walls on E & W
      if (e === 0 && w === 0 && (n === 1 || s === 1) && n !== 0 && s !== 0) {
        const wx = (x + 0.5) * CELL_SIZE;
        const wz = (z + 0.5) * CELL_SIZE;
        // Check if adjacent to treasure room
        const touchesTreasure =
          treasureRoomId >= 0 &&
          ((n === 1 && isCellInRoom(x, z - 1, rooms[treasureRoomId])) ||
            (s === 1 && isCellInRoom(x, z + 1, rooms[treasureRoomId])));

        if (touchesTreasure || rand() < 0.42) {
          doors.push({
            id: uid('door'),
            gridX: x,
            gridZ: z,
            x: wx,
            z: wz,
            orientation: 'ew',
            locked: touchesTreasure && doors.filter((d) => d.locked).length === 0,
            isOpen: false,
            openProgress: 0,
          });
          usedDoorCells.add(key);
        } else {
          arches.push({
            id: uid('arch'),
            x: wx,
            z: wz,
            orientation: 'ew',
          });
          usedDoorCells.add(key);
        }
      } else if (n === 0 && s === 0 && (e === 1 || w === 1) && e !== 0 && w !== 0) {
        const wx = (x + 0.5) * CELL_SIZE;
        const wz = (z + 0.5) * CELL_SIZE;
        const touchesTreasure =
          treasureRoomId >= 0 &&
          ((e === 1 && isCellInRoom(x + 1, z, rooms[treasureRoomId])) ||
            (w === 1 && isCellInRoom(x - 1, z, rooms[treasureRoomId])));

        if (touchesTreasure || rand() < 0.42) {
          doors.push({
            id: uid('door'),
            gridX: x,
            gridZ: z,
            x: wx,
            z: wz,
            orientation: 'ns',
            locked: touchesTreasure && doors.filter((d) => d.locked).length === 0,
            isOpen: false,
            openProgress: 0,
          });
          usedDoorCells.add(key);
        } else {
          arches.push({
            id: uid('arch'),
            x: wx,
            z: wz,
            orientation: 'ns',
          });
          usedDoorCells.add(key);
        }
      }
    }
  }

  // Props & Entities
  const pillars: PillarProp[] = [];
  const torches: TorchProp[] = [];
  const crystals: CrystalProp[] = [];
  const chests: ChestProp[] = [];
  const traps: TrapProp[] = [];
  const shrines: ShrineProp[] = [];
  const initialEnemies: EnemyEntity[] = [];
  const initialLoot: WorldLoot[] = [];

  const hasLockedDoor = doors.some((d) => d.locked);
  let keyPlaced = false;

  // Populate each room
  for (const room of rooms) {
    // Pillars in 4x4 or larger rooms (placed symmetrically inward from corners so walkways stay wide)
    if (room.gw >= 4 && room.gh >= 4) {
      const px1 = (room.gx + 1.15) * CELL_SIZE;
      const px2 = (room.gx + room.gw - 1.15) * CELL_SIZE;
      const pz1 = (room.gz + 1.15) * CELL_SIZE;
      const pz2 = (room.gz + room.gh - 1.15) * CELL_SIZE;
      [
        [px1, pz1],
        [px2, pz1],
        [px1, pz2],
        [px2, pz2],
      ].forEach(([px, pz]) => {
        pillars.push({ id: uid('pillar'), x: px, z: pz, radius: 0.55 });
      });
    }

    // Wall torches around room perimeter (attach only to solid walls!)
    const wallCandidates: Array<{ x: number; z: number; dir: 'n' | 's' | 'e' | 'w' }> = [];
    for (let x = room.gx; x < room.gx + room.gw; x++) {
      if (getCell(x, room.gz - 1) === 0) {
        wallCandidates.push({
          x: (x + 0.5) * CELL_SIZE,
          z: room.gz * CELL_SIZE + 0.22,
          dir: 'n',
        });
      }
      if (getCell(x, room.gz + room.gh) === 0) {
        wallCandidates.push({
          x: (x + 0.5) * CELL_SIZE,
          z: (room.gz + room.gh) * CELL_SIZE - 0.22,
          dir: 's',
        });
      }
    }
    for (let z = room.gz; z < room.gz + room.gh; z++) {
      if (getCell(room.gx - 1, z) === 0) {
        wallCandidates.push({
          x: room.gx * CELL_SIZE + 0.22,
          z: (z + 0.5) * CELL_SIZE,
          dir: 'w',
        });
      }
      if (getCell(room.gx + room.gw, z) === 0) {
        wallCandidates.push({
          x: (room.gx + room.gw) * CELL_SIZE - 0.22,
          z: (z + 0.5) * CELL_SIZE,
          dir: 'e',
        });
      }
    }

    const torchCount = room.type === 'boss' ? 4 : 2;
    for (let t = 0; t < torchCount && wallCandidates.length > 0; t++) {
      const idx = Math.floor((t / torchCount) * wallCandidates.length);
      const cand = wallCandidates.splice(idx, 1)[0];
      torches.push({
        id: uid('torch'),
        x: cand.x,
        y: 2.45,
        z: cand.z,
        wallDir: cand.dir,
        color: room.type === 'boss' ? '#a855f7' : room.type === 'shrine' ? '#38bdf8' : '#fb923c',
      });
    }

    // Glowing arcane crystal clusters in corners
    const cornerPositions = [
      [(room.gx + 0.42) * CELL_SIZE, (room.gz + 0.42) * CELL_SIZE],
      [(room.gx + room.gw - 0.42) * CELL_SIZE, (room.gz + 0.42) * CELL_SIZE],
      [(room.gx + 0.42) * CELL_SIZE, (room.gz + room.gh - 0.42) * CELL_SIZE],
      [(room.gx + room.gw - 0.42) * CELL_SIZE, (room.gz + room.gh - 0.42) * CELL_SIZE],
    ];
    const crystalColor =
      room.type === 'boss'
        ? '#c084fc'
        : room.type === 'treasure'
          ? '#fbbf24'
          : rand() > 0.45
            ? '#38bdf8'
            : '#a855f7';

    const numCrystals = room.type === 'shrine' || room.type === 'boss' ? 2 : 1;
    for (let c = 0; c < numCrystals; c++) {
      const [cx, cz] = cornerPositions[(c * 2 + room.id) % cornerPositions.length];
      crystals.push({
        id: uid('crystal'),
        x: cx,
        z: cz,
        scale: 0.75 + rand() * 0.55,
        rotY: rand() * Math.PI * 2,
        color: crystalColor,
      });
    }

    // Room-specific content
    if (room.type === 'entrance') {
      // Starting supply chest in entrance room on Floor 1 or small health potion drop
      if (floor === 1) {
        chests.push({
          id: uid('chest'),
          x: room.centerX + 2.2,
          z: room.centerZ - 1.8,
          rotY: -Math.PI * 0.25,
          rarity: 'uncommon',
          locked: false,
          opened: false,
          openProgress: 0,
          roomId: room.id,
        });
      } else {
        initialLoot.push({
          id: uid('loot'),
          x: room.centerX + 1.8,
          y: 0.5,
          z: room.centerZ,
          kind: 'item',
          item: createHealthPotion(floor),
          collected: false,
          spawnTime: 0,
        });
      }
    } else if (room.type === 'shrine') {
      shrines.push({
        id: uid('shrine'),
        x: room.centerX,
        z: room.centerZ,
        used: false,
        healAmount: 55 + floor * 12,
      });
      // Place a key near the shrine if the dungeon has a locked vault
      if (hasLockedDoor && !keyPlaced) {
        keyPlaced = true;
        initialLoot.push({
          id: uid('loot_key'),
          x: room.centerX + 1.8,
          y: 0.55,
          z: room.centerZ + 1.4,
          kind: 'item',
          item: createDungeonKey(floor),
          collected: false,
          spawnTime: 0,
        });
      }
      // 1 Dark Mage or Skeleton guarding the sanctuary
      initialEnemies.push(
        createEnemy(rand() > 0.5 ? 'dark_mage' : 'skeleton', room.centerX - 2.0, room.centerZ + 1.8, floor, room.id)
      );
    } else if (room.type === 'treasure') {
      chests.push({
        id: uid('chest'),
        x: room.centerX,
        z: room.centerZ,
        rotY: 0,
        rarity: floor >= 3 ? 'epic' : 'rare',
        locked: false,
        opened: false,
        openProgress: 0,
        roomId: room.id,
      });
      // Gold coin scatter in vault
      for (let g = 0; g < 3; g++) {
        const ang = (g / 3) * Math.PI * 2;
        initialLoot.push({
          id: uid('coin'),
          x: room.centerX + Math.cos(ang) * 2.1,
          y: 0.4,
          z: room.centerZ + Math.sin(ang) * 2.1,
          kind: 'coin',
          goldAmount: 15 + floor * 8,
          collected: false,
          spawnTime: 0,
        });
      }
      // Guardian protecting the vault
      initialEnemies.push(
        createEnemy('guardian', room.centerX + 2.2, room.centerZ + 2.0, floor, room.id)
      );
    } else if (room.type === 'boss') {
      initialEnemies.push(createEnemy('boss', room.centerX, room.centerZ, floor, room.id));
    } else if (room.type === 'exit') {
      // Guardian protecting the exit gate + 1-2 minions
      initialEnemies.push(createEnemy('guardian', room.centerX, room.centerZ + 1.6, floor, room.id));
      initialEnemies.push(
        createEnemy(rand() > 0.5 ? 'dark_mage' : 'skeleton', room.centerX - 2.4, room.centerZ - 1.5, floor, room.id)
      );
      if (floor >= 3) {
        initialEnemies.push(createEnemy('goblin', room.centerX + 2.4, room.centerZ - 1.5, floor, room.id));
      }
    } else {
      // Combat room
      const enemyCount = Math.min(4, 2 + Math.floor(rand() * 2) + (floor >= 3 ? 1 : 0));
      const pool: EnemyKind[] =
        floor === 1
          ? ['slime', 'skeleton', 'goblin', 'dark_mage']
          : ['slime', 'skeleton', 'goblin', 'dark_mage', 'guardian'];

      for (let e = 0; e < enemyCount; e++) {
        const kind = pool[Math.floor(rand() * pool.length)];
        const angle = (e / enemyCount) * Math.PI * 2 + rand() * 0.6;
        const dist = 1.6 + rand() * Math.min(room.gw, room.gh) * 0.85;
        const ex = room.centerX + Math.cos(angle) * dist;
        const ez = room.centerZ + Math.sin(angle) * dist;
        initialEnemies.push(createEnemy(kind, ex, ez, floor, room.id));
      }

      // Chance for a chest in combat room
      if (rand() < 0.45) {
        chests.push({
          id: uid('chest'),
          x: room.centerX + (rand() - 0.5) * 2.5,
          z: room.centerZ + (rand() - 0.5) * 2.5,
          rotY: rand() * Math.PI * 2,
          rarity: rand() < 0.35 ? 'rare' : 'uncommon',
          locked: false,
          opened: false,
          openProgress: 0,
          roomId: room.id,
        });
      }

      // Floor spike trap in combat room
      if (rand() < 0.55) {
        traps.push({
          id: uid('trap'),
          x: room.centerX,
          z: room.centerZ,
          phaseOffset: rand() * Math.PI * 2,
          active: false,
          damage: 10 + floor * 3,
        });
      }

      // Place key if needed and not placed yet
      if (hasLockedDoor && !keyPlaced) {
        keyPlaced = true;
        initialLoot.push({
          id: uid('loot_key'),
          x: room.centerX + 1.4,
          y: 0.55,
          z: room.centerZ - 1.4,
          kind: 'item',
          item: createDungeonKey(floor),
          collected: false,
          spawnTime: 0,
        });
      } else if (rand() < 0.35) {
        initialLoot.push({
          id: uid('loot_drop'),
          x: room.centerX - 1.6,
          y: 0.5,
          z: room.centerZ + 1.6,
          kind: 'item',
          item: generateProceduralItem(floor, 'enemy'),
          collected: false,
          spawnTime: 0,
        });
      }
    }
  }

  // If a locked door exists and no key was placed yet, put one in the entrance room
  if (hasLockedDoor && !keyPlaced) {
    initialLoot.push({
      id: uid('loot_key_fallback'),
      x: rooms[0].centerX - 2.0,
      y: 0.55,
      z: rooms[0].centerZ + 1.5,
      kind: 'item',
      item: createDungeonKey(floor),
      collected: false,
      spawnTime: 0,
    });
  }

  // Determine initial yaw facing toward the center of the dungeon from spawn
  const spawnRoom = rooms[0];
  const exitRoom = rooms[farthestIdx];
  const initialYaw = Math.atan2(
    -(exitRoom.centerX - spawnRoom.centerX),
    -(exitRoom.centerZ - spawnRoom.centerZ)
  );

  // Place exit portal near back edge of exit/boss room
  const exitPos = {
    x: exitRoom.centerX,
    z: (exitRoom.gz + 0.72) * CELL_SIZE,
    roomId: exitRoom.id,
  };

  return {
    floor,
    seed,
    isBossFloor,
    gridWidth,
    gridHeight,
    cellSize: CELL_SIZE,
    wallHeight: WALL_HEIGHT,
    grid,
    rooms,
    spawnPos: {
      x: spawnRoom.centerX,
      z: spawnRoom.centerZ,
      yaw: initialYaw,
    },
    exitPos,
    pillars,
    arches,
    torches,
    crystals,
    doors,
    chests,
    traps,
    shrines,
    initialEnemies,
    initialLoot,
  };
}

function isCellInRoom(gx: number, gz: number, room: DungeonRoom): boolean {
  return gx >= room.gx && gx < room.gx + room.gw && gz >= room.gz && gz < room.gz + room.gh;
}

export function isWalkableCell(
  dungeon: DungeonData,
  gx: number,
  gz: number,
  doors: DoorProp[]
): boolean {
  if (gx < 0 || gx >= dungeon.gridWidth || gz < 0 || gz >= dungeon.gridHeight) return false;
  if (dungeon.grid[gz * dungeon.gridWidth + gx] === 0) return false;
  for (const d of doors) {
    if (!d.isOpen && d.gridX === gx && d.gridZ === gz) return false;
  }
  return true;
}

// Smooth circle-vs-grid-walls + pillars + closed-doors collision solver
export function resolveCircleDungeonCollision(
  dungeon: DungeonData,
  doors: DoorProp[],
  x: number,
  z: number,
  radius: number
): { x: number; z: number; collided: boolean } {
  let nx = x;
  let nz = z;
  let collided = false;
  const cs = dungeon.cellSize;

  const minGx = Math.floor((nx - radius) / cs) - 1;
  const maxGx = Math.floor((nx + radius) / cs) + 1;
  const minGz = Math.floor((nz - radius) / cs) - 1;
  const maxGz = Math.floor((nz + radius) / cs) + 1;

  for (let gz = minGz; gz <= maxGz; gz++) {
    for (let gx = minGx; gx <= maxGx; gx++) {
      if (isWalkableCell(dungeon, gx, gz, doors)) continue;
      // Closest point on solid cell AABB to circle center
      const boxMinX = gx * cs;
      const boxMaxX = (gx + 1) * cs;
      const boxMinZ = gz * cs;
      const boxMaxZ = (gz + 1) * cs;

      const closestX = Math.max(boxMinX, Math.min(nx, boxMaxX));
      const closestZ = Math.max(boxMinZ, Math.min(nz, boxMaxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        collided = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          nx += (dx / dist) * push;
          nz += (dz / dist) * push;
        } else {
          // Deep overlap fallback: push out along shallowest axis
          const penLeft = Math.abs(nx - boxMinX);
          const penRight = Math.abs(boxMaxX - nx);
          const penTop = Math.abs(nz - boxMinZ);
          const penBot = Math.abs(boxMaxZ - nz);
          const m = Math.min(penLeft, penRight, penTop, penBot);
          if (m === penLeft) nx = boxMinX - radius;
          else if (m === penRight) nx = boxMaxX + radius;
          else if (m === penTop) nz = boxMinZ - radius;
          else nz = boxMaxZ + radius;
        }
      }
    }
  }

  // Pillar cylinder collision
  for (const p of dungeon.pillars) {
    const dx = nx - p.x;
    const dz = nz - p.z;
    const minDist = radius + p.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      collided = true;
      const dist = Math.sqrt(distSq) || 0.001;
      const push = minDist - dist;
      nx += (dx / dist) * push;
      nz += (dz / dist) * push;
    }
  }

  return { x: nx, z: nz, collided };
}

export function hasLineOfSight(
  dungeon: DungeonData,
  doors: DoorProp[],
  x1: number,
  z1: number,
  x2: number,
  z2: number
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / 0.8));
  const cs = dungeon.cellSize;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const gx = Math.floor((x1 + dx * t) / cs);
    const gz = Math.floor((z1 + dz * t) / cs);
    if (!isWalkableCell(dungeon, gx, gz, doors)) return false;
  }
  return true;
}

// Pre-allocated zero-GC BFS scratch buffers
let _bfsCap = 0;
let _bfsVisited = new Uint8Array(0);
let _bfsParent = new Int32Array(0);
let _bfsQueue = new Int32Array(0);
const _bfsDirs = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

// Zero-allocation BFS path step for enemies navigating corridors around walls
export function getNextPathTarget(
  dungeon: DungeonData,
  doors: DoorProp[],
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number
): { x: number; z: number } {
  const cs = dungeon.cellSize;
  const startGx = Math.floor(fromX / cs);
  const startGz = Math.floor(fromZ / cs);
  const targetGx = Math.floor(toX / cs);
  const targetGz = Math.floor(toZ / cs);

  if (startGx === targetGx && startGz === targetGz) {
    return { x: toX, z: toZ };
  }

  if (hasLineOfSight(dungeon, doors, fromX, fromZ, toX, toZ)) {
    return { x: toX, z: toZ };
  }

  const w = dungeon.gridWidth;
  const h = dungeon.gridHeight;
  const total = w * h;
  if (_bfsCap < total) {
    _bfsCap = total;
    _bfsVisited = new Uint8Array(total);
    _bfsParent = new Int32Array(total);
    _bfsQueue = new Int32Array(total);
  } else {
    _bfsVisited.fill(0, 0, total);
  }

  const startIdx = startGz * w + startGx;
  const targetIdx = targetGz * w + targetGx;

  _bfsVisited[startIdx] = 1;
  _bfsParent[startIdx] = -1;
  _bfsQueue[0] = startIdx;

  let found = false;
  let explored = 0;
  let head = 0;
  let tail = 1;

  while (head < tail && explored < 140) {
    const curr = _bfsQueue[head++];
    explored++;
    if (curr === targetIdx) {
      found = true;
      break;
    }
    const cx = curr % w;
    const cz = (curr - cx) / w;
    for (let d = 0; d < 4; d++) {
      const nx = cx + _bfsDirs[d][0];
      const nz = cz + _bfsDirs[d][1];
      if (!isWalkableCell(dungeon, nx, nz, doors)) continue;
      const nIdx = nz * w + nx;
      if (_bfsVisited[nIdx] === 0) {
        _bfsVisited[nIdx] = 1;
        _bfsParent[nIdx] = curr;
        _bfsQueue[tail++] = nIdx;
      }
    }
  }

  if (!found) {
    return { x: toX, z: toZ };
  }

  let step = targetIdx;
  while (_bfsParent[step] !== -1 && _bfsParent[step] !== startIdx) {
    step = _bfsParent[step];
  }
  const sx = step % w;
  const sz = (step - sx) / w;
  return {
    x: (sx + 0.5) * cs,
    z: (sz + 0.5) * cs,
  };
}
