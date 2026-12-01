import { create } from 'zustand';
import {
  DungeonData,
  FloatingDamage,
  GameItem,
  GamePhase,
  InteractPrompt,
  PersistentProgress,
  ToastNotice,
  UpgradeOption,
} from './types';
import { generateDungeon } from './dungeonGenerator';
import { createHealthPotion, createStarterWeapon, rollUpgradeOptions } from './items';
import { resetRuntimeForDungeon, resetTouchInputs, runtime } from './runtimeState';
import { audio } from './audio';

const STORAGE_KEY = 'dungeon_zero_progress_v1';

const DEFAULT_PERSISTENT: PersistentProgress = {
  bestFloor: 1,
  highestLevel: 1,
  totalKills: 0,
  totalBossesSlain: 0,
  totalGold: 0,
  runsPlayed: 0,
  muted: false,
  lowQuality: false,
};

function loadPersistent(): PersistentProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PERSISTENT };
    return { ...DEFAULT_PERSISTENT, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_PERSISTENT };
  }
}

function savePersistent(p: PersistentProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ComputedPlayerStats {
  attack: number;
  defense: number;
  maxHp: number;
  moveSpeed: number; // multiplier around 1.0
  critChance: number;
  attackSpeed: number; // multiplier around 1.0
  range: number;
  lifesteal: number;
}

export interface ActiveBossHud {
  id: string;
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
}

interface GameStoreState {
  phase: GamePhase;
  floor: number;
  dungeon: DungeonData;

  // Player stats & vitals
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  xp: number;
  xpToNext: number;
  level: number;
  gold: number;
  kills: number;
  bossesSlain: number;

  // Base stats before gear bonuses
  baseAttack: number;
  baseDefense: number;
  baseMaxHp: number;
  baseMoveSpeed: number;
  baseCritChance: number;
  baseAttackSpeed: number;

  // Equipment & Inventory
  equippedWeapon: GameItem;
  equippedArmor: GameItem | null;
  equippedArtifact: GameItem | null;
  inventory: GameItem[];

  // UI feedback states
  pendingUpgrades: UpgradeOption[];
  floatingDamages: FloatingDamage[];
  toasts: ToastNotice[];
  interactPrompt: InteractPrompt | null;
  activeBoss: ActiveBossHud | null;
  exitUnlocked: boolean;
  thirdPerson: boolean;
  pointerLocked: boolean;
  damageFlash: number;
  parryFlash: number;
  healFlash: number;
  muted: boolean;
  lowQuality: boolean;
  touchControlsMode: 'auto' | 'on' | 'off';
  persistent: PersistentProgress;

  // Computed helper
  getComputedStats: () => ComputedPlayerStats;
  getKeyCount: () => number;
  getPotionCount: () => number;

  // Actions
  startNewRun: () => void;
  descendNextFloor: () => void;
  setPhase: (phase: GamePhase) => void;
  toggleInventory: () => void;
  toggleThirdPerson: () => void;
  toggleMute: () => void;
  toggleLowQuality: () => void;
  cycleTouchControlsMode: () => void;
  setPointerLocked: (locked: boolean) => void;
  syncHudVitals: (stamina: number, maxStamina: number) => void;
  setInteractPrompt: (prompt: InteractPrompt | null) => void;
  setActiveBoss: (boss: ActiveBossHud | null) => void;
  setExitUnlocked: (unlocked: boolean) => void;

  // Progression & combat actions
  addGold: (amount: number) => void;
  addItemToInventory: (item: GameItem) => void;
  consumeKey: () => boolean;
  equipItem: (itemId: string) => void;
  useConsumable: (itemId?: string) => boolean;
  dropItem: (itemId: string) => void;
  gainXp: (amount: number, isBoss?: boolean) => void;
  selectUpgrade: (upgradeId: string) => void;
  takePlayerDamage: (rawDamage: number, blocked?: boolean, perfectParry?: boolean) => number;
  healPlayer: (amount: number) => void;
  spawnFloatingDamage: (entry: Omit<FloatingDamage, 'id' | 'createdAt'>) => void;
  pushToast: (message: string, accent?: string) => void;
  triggerParryFlash: () => void;
}

const initialPersistent = loadPersistent();
audio.setMuted(initialPersistent.muted);
const initialDungeon = generateDungeon(1);
resetRuntimeForDungeon(initialDungeon);

let noticeSeq = 1;

export const useGameStore = create<GameStoreState>((set, get) => ({
  phase: 'title',
  floor: 1,
  dungeon: initialDungeon,

  hp: 100,
  maxHp: 100,
  stamina: 100,
  maxStamina: 100,
  xp: 0,
  xpToNext: 100,
  level: 1,
  gold: 0,
  kills: 0,
  bossesSlain: 0,

  baseAttack: 8,
  baseDefense: 2,
  baseMaxHp: 100,
  baseMoveSpeed: 1.0,
  baseCritChance: 0.08,
  baseAttackSpeed: 1.0,

  equippedWeapon: createStarterWeapon(),
  equippedArmor: null,
  equippedArtifact: null,
  inventory: [createHealthPotion(1)],

  pendingUpgrades: [],
  floatingDamages: [],
  toasts: [],
  interactPrompt: null,
  activeBoss: null,
  exitUnlocked: true,
  thirdPerson: false,
  pointerLocked: false,
  damageFlash: 0,
  parryFlash: 0,
  healFlash: 0,
  muted: initialPersistent.muted,
  lowQuality: Boolean(initialPersistent.lowQuality),
  touchControlsMode: 'auto',
  persistent: initialPersistent,

  getComputedStats: () => {
    const s = get();
    const items = [s.equippedWeapon, s.equippedArmor, s.equippedArtifact].filter(
      (i): i is GameItem => Boolean(i)
    );
    let attack = s.baseAttack;
    let defense = s.baseDefense;
    let maxHp = s.baseMaxHp;
    let moveSpeed = s.baseMoveSpeed;
    let critChance = s.baseCritChance;
    let attackSpeed = s.baseAttackSpeed;
    let lifesteal = 0;

    for (const item of items) {
      attack += item.stats.attack ?? 0;
      defense += item.stats.defense ?? 0;
      maxHp += item.stats.maxHp ?? 0;
      moveSpeed += item.stats.speed ?? 0;
      critChance += item.stats.critChance ?? 0;
      attackSpeed += item.stats.attackSpeed ?? 0;
      lifesteal += item.stats.lifesteal ?? 0;
    }

    return {
      attack: Math.max(4, Math.round(attack)),
      defense: Math.max(0, Math.round(defense)),
      maxHp: Math.max(40, Math.round(maxHp)),
      moveSpeed: Math.max(0.65, Math.min(1.85, moveSpeed)),
      critChance: Math.max(0.05, Math.min(0.85, critChance)),
      attackSpeed: Math.max(0.6, Math.min(2.2, attackSpeed)),
      range: s.equippedWeapon.stats.range ?? 3.0,
      lifesteal,
    };
  },

  getKeyCount: () => get().inventory.filter((i) => i.category === 'key').length,
  getPotionCount: () => get().inventory.filter((i) => i.category === 'consumable').length,

  startNewRun: () => {
    audio.unlock();
    const newDungeon = generateDungeon(1);
    resetRuntimeForDungeon(newDungeon);
    const starterWeapon = createStarterWeapon();
    const starterPotion = createHealthPotion(1);

    const nextPersistent: PersistentProgress = {
      ...get().persistent,
      runsPlayed: get().persistent.runsPlayed + 1,
    };
    savePersistent(nextPersistent);

    set({
      phase: 'playing',
      floor: 1,
      dungeon: newDungeon,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      maxStamina: 100,
      xp: 0,
      xpToNext: 100,
      level: 1,
      gold: 0,
      kills: 0,
      bossesSlain: 0,
      baseAttack: 8,
      baseDefense: 2,
      baseMaxHp: 100,
      baseMoveSpeed: 1.0,
      baseCritChance: 0.08,
      baseAttackSpeed: 1.0,
      equippedWeapon: starterWeapon,
      equippedArmor: null,
      equippedArtifact: null,
      inventory: [starterPotion],
      pendingUpgrades: [],
      floatingDamages: [],
      toasts: [
        {
          id: `t_${noticeSeq++}`,
          message: 'Floor 1 — The Outer Crypt. Find the exit gate.',
          accent: '#38bdf8',
          createdAt: Date.now(),
        },
      ],
      interactPrompt: null,
      activeBoss: null,
      exitUnlocked: !newDungeon.isBossFloor,
      damageFlash: 0,
      parryFlash: 0,
      healFlash: 0,
      persistent: nextPersistent,
    });
  },

  descendNextFloor: () => {
    const nextFloor = get().floor + 1;
    const newDungeon = generateDungeon(nextFloor);
    resetRuntimeForDungeon(newDungeon);

    const stats = get().getComputedStats();
    const restoredHp = Math.min(stats.maxHp, get().hp + Math.round(stats.maxHp * 0.25));

    const nextPersistent: PersistentProgress = {
      ...get().persistent,
      bestFloor: Math.max(get().persistent.bestFloor, nextFloor),
    };
    savePersistent(nextPersistent);

    audio.playDoor();

    set({
      phase: 'playing',
      floor: nextFloor,
      dungeon: newDungeon,
      hp: restoredHp,
      maxHp: stats.maxHp,
      activeBoss: null,
      exitUnlocked: !newDungeon.isBossFloor,
      interactPrompt: null,
      persistent: nextPersistent,
      toasts: [
        ...get().toasts.slice(-3),
        {
          id: `t_${noticeSeq++}`,
          message: newDungeon.isBossFloor
            ? `Floor ${nextFloor} — Boss Chamber detected. Slay the Warden to unlock the portal.`
            : `Descended to Floor ${nextFloor}. Enemies grow stronger.`,
          accent: newDungeon.isBossFloor ? '#c084fc' : '#38bdf8',
          createdAt: Date.now(),
        },
      ],
    });
  },

  setPhase: (phase) => {
    if (phase !== 'playing') {
      resetTouchInputs();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
    set({ phase });
  },

  toggleInventory: () => {
    const curr = get().phase;
    if (curr === 'playing') {
      resetTouchInputs();
      if (document.pointerLockElement) document.exitPointerLock?.();
      set({ phase: 'inventory' });
    } else if (curr === 'inventory') {
      set({ phase: 'playing' });
    }
  },

  toggleThirdPerson: () => {
    const next = !get().thirdPerson;
    set({ thirdPerson: next });
    get().pushToast(next ? 'Camera: Third-Person View' : 'Camera: First-Person View', '#38bdf8');
  },

  toggleMute: () => {
    const next = !get().muted;
    audio.setMuted(next);
    const nextPersistent = { ...get().persistent, muted: next };
    savePersistent(nextPersistent);
    set({ muted: next, persistent: nextPersistent });
  },

  toggleLowQuality: () => {
    const next = !get().lowQuality;
    const nextPersistent = { ...get().persistent, lowQuality: next };
    savePersistent(nextPersistent);
    set({ lowQuality: next, persistent: nextPersistent });
    get().pushToast(next ? 'Graphics: Performance Mode' : 'Graphics: Standard Mode', '#38bdf8');
  },

  cycleTouchControlsMode: () => {
    const curr = get().touchControlsMode;
    const next: 'auto' | 'on' | 'off' = curr === 'off' ? 'auto' : 'off';
    if (next === 'off') resetTouchInputs();
    set({ touchControlsMode: next });
    get().pushToast(`Touch Controls: ${next === 'off' ? 'Off' : 'On'}`, '#38bdf8');
  },

  setPointerLocked: (locked) => set({ pointerLocked: locked }),

  syncHudVitals: (stamina, maxStamina) => {
    const s = get();
    if (Math.abs(s.stamina - stamina) > 0.8 || s.maxStamina !== maxStamina) {
      set({ stamina, maxStamina });
    }
  },

  setInteractPrompt: (prompt) => {
    const curr = get().interactPrompt;
    if (curr?.id === prompt?.id && curr?.label === prompt?.label && curr?.locked === prompt?.locked) {
      return;
    }
    set({ interactPrompt: prompt });
  },

  setActiveBoss: (boss) => {
    const curr = get().activeBoss;
    if (
      curr?.id === boss?.id &&
      curr?.hp === boss?.hp &&
      curr?.phase === boss?.phase
    ) {
      return;
    }
    set({ activeBoss: boss });
  },

  setExitUnlocked: (unlocked) => {
    runtime.exitUnlocked = unlocked;
    set({ exitUnlocked: unlocked });
  },

  addGold: (amount) => {
    const nextPersistent: PersistentProgress = {
      ...get().persistent,
      totalGold: get().persistent.totalGold + amount,
    };
    savePersistent(nextPersistent);
    set({ gold: get().gold + amount, persistent: nextPersistent });
  },

  addItemToInventory: (item) => {
    set((s) => ({ inventory: [item, ...s.inventory] }));
    get().pushToast(`Acquired ${item.name}`, item.accentColor);
  },

  consumeKey: () => {
    const inv = get().inventory;
    const idx = inv.findIndex((i) => i.category === 'key');
    if (idx === -1) return false;
    const next = [...inv];
    next.splice(idx, 1);
    set({ inventory: next });
    return true;
  },

  equipItem: (itemId) => {
    const s = get();
    const idx = s.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = s.inventory[idx];
    const nextInv = [...s.inventory];
    nextInv.splice(idx, 1);

    let nextWeapon = s.equippedWeapon;
    let nextArmor = s.equippedArmor;
    let nextArtifact = s.equippedArtifact;

    if (item.category === 'weapon') {
      if (nextWeapon) nextInv.unshift(nextWeapon);
      nextWeapon = item;
    } else if (item.category === 'armor') {
      if (nextArmor) nextInv.unshift(nextArmor);
      nextArmor = item;
    } else if (item.category === 'artifact') {
      if (nextArtifact) nextInv.unshift(nextArtifact);
      nextArtifact = item;
    } else {
      return;
    }

    audio.playLootPickup(item.rarity === 'epic' || item.rarity === 'legendary');

    set({
      equippedWeapon: nextWeapon,
      equippedArmor: nextArmor,
      equippedArtifact: nextArtifact,
      inventory: nextInv,
    });

    // Recompute max HP and clamp HP smoothly
    const stats = get().getComputedStats();
    const hpDelta = stats.maxHp - s.maxHp;
    set({
      maxHp: stats.maxHp,
      hp: Math.min(stats.maxHp, Math.max(1, s.hp + Math.max(0, hpDelta))),
    });
  },

  useConsumable: (itemId) => {
    const s = get();
    const idx = itemId
      ? s.inventory.findIndex((i) => i.id === itemId && i.category === 'consumable')
      : s.inventory.findIndex((i) => i.category === 'consumable');

    if (idx === -1) {
      get().pushToast('No health potions remaining', '#f87171');
      return false;
    }
    const potion = s.inventory[idx];
    const heal = potion.stats.healAmount ?? 40;
    const nextInv = [...s.inventory];
    nextInv.splice(idx, 1);
    set({ inventory: nextInv });
    get().healPlayer(heal);
    return true;
  },

  dropItem: (itemId) => {
    const s = get();
    const item = s.inventory.find((i) => i.id === itemId);
    if (!item) return;
    set({ inventory: s.inventory.filter((i) => i.id !== itemId) });
    // Place back into the 3D world in front of the player
    const fx = -Math.sin(runtime.yaw) * 1.4;
    const fz = -Math.cos(runtime.yaw) * 1.4;
    runtime.loot.push({
      id: `drop_${Date.now()}_${Math.random()}`,
      x: runtime.px + fx,
      y: 0.5,
      z: runtime.pz + fz,
      kind: 'item',
      item,
      collected: false,
      spawnTime: performance.now() / 1000,
    });
    runtime.lootVersion++;
  },

  gainXp: (amount, isBoss = false) => {
    const s = get();
    let xp = s.xp + amount;
    let level = s.level;
    let xpToNext = s.xpToNext;
    let leveledUp = false;
    let baseMaxHp = s.baseMaxHp;
    let baseAttack = s.baseAttack;
    let baseDefense = s.baseDefense;

    while (xp >= xpToNext) {
      xp -= xpToNext;
      level += 1;
      xpToNext = Math.round(100 * Math.pow(1.32, level - 1));
      baseMaxHp += 10;
      baseAttack += 2;
      baseDefense += 1;
      leveledUp = true;
    }

    const nextKills = s.kills + 1;
    const nextBosses = s.bossesSlain + (isBoss ? 1 : 0);
    const nextPersistent: PersistentProgress = {
      ...s.persistent,
      highestLevel: Math.max(s.persistent.highestLevel, level),
      totalKills: s.persistent.totalKills + 1,
      totalBossesSlain: s.persistent.totalBossesSlain + (isBoss ? 1 : 0),
    };
    savePersistent(nextPersistent);

    set({
      xp,
      level,
      xpToNext,
      baseMaxHp,
      baseAttack,
      baseDefense,
      kills: nextKills,
      bossesSlain: nextBosses,
      persistent: nextPersistent,
    });

    if (leveledUp) {
      const stats = get().getComputedStats();
      const healed = Math.min(stats.maxHp, get().hp + Math.round(stats.maxHp * 0.3));
      audio.playLevelUp();
      resetTouchInputs();
      if (document.pointerLockElement) document.exitPointerLock?.();
      set({
        maxHp: stats.maxHp,
        hp: healed,
        pendingUpgrades: rollUpgradeOptions(level),
        phase: 'levelup',
      });
    }
  },

  selectUpgrade: (upgradeId) => {
    const s = get();
    const chosen = s.pendingUpgrades.find((u) => u.id === upgradeId);
    if (!chosen) return;

    const patch: Partial<GameStoreState> = {
      pendingUpgrades: [],
      phase: 'playing',
    };

    if (chosen.kind === 'attack') patch.baseAttack = s.baseAttack + chosen.value;
    if (chosen.kind === 'maxHp') patch.baseMaxHp = s.baseMaxHp + chosen.value;
    if (chosen.kind === 'speed') patch.baseMoveSpeed = s.baseMoveSpeed + chosen.value;
    if (chosen.kind === 'defense') patch.baseDefense = s.baseDefense + chosen.value;
    if (chosen.kind === 'crit') patch.baseCritChance = s.baseCritChance + chosen.value;
    if (chosen.kind === 'attackSpeed') patch.baseAttackSpeed = s.baseAttackSpeed + chosen.value;

    set(patch);
    const stats = get().getComputedStats();
    const newHp =
      chosen.kind === 'maxHp'
        ? Math.min(stats.maxHp, get().hp + chosen.value + 15)
        : Math.min(stats.maxHp, get().hp);
    set({ maxHp: stats.maxHp, hp: newHp });
    get().pushToast(`Upgrade Selected: ${chosen.title} (${chosen.statLabel})`, '#fbbf24');
  },

  takePlayerDamage: (rawDamage, blocked = false, perfectParry = false) => {
    const s = get();
    if (s.phase !== 'playing') return 0;

    if (perfectParry) {
      audio.playBlock(true);
      get().triggerParryFlash();
      get().spawnFloatingDamage({
        amount: 0,
        text: 'PERFECT PARRY',
        isCrit: true,
        isPlayerHit: false,
        screenX: 50,
        screenY: 42,
      });
      return 0;
    }

    const stats = s.getComputedStats();
    const mitigated = Math.max(1, Math.round(rawDamage - stats.defense * 0.65));
    const finalDmg = blocked ? Math.max(1, Math.round(mitigated * 0.28)) : mitigated;

    if (blocked) {
      audio.playBlock(false);
    } else {
      audio.playPlayerHurt();
      runtime.shakeTrauma = Math.min(1, runtime.shakeTrauma + 0.52);
    }

    const nextHp = Math.max(0, s.hp - finalDmg);
    set({
      hp: nextHp,
      damageFlash: blocked ? 0.35 : 1.0,
    });

    get().spawnFloatingDamage({
      amount: finalDmg,
      text: blocked ? `BLOCKED -${finalDmg}` : undefined,
      isCrit: false,
      isPlayerHit: true,
      screenX: 46 + Math.random() * 8,
      screenY: 56 + Math.random() * 6,
    });

    if (nextHp <= 0) {
      resetTouchInputs();
      if (document.pointerLockElement) document.exitPointerLock?.();
      set({ phase: 'gameover' });
    }

    return finalDmg;
  },

  healPlayer: (amount) => {
    const s = get();
    const stats = s.getComputedStats();
    const nextHp = Math.min(stats.maxHp, s.hp + amount);
    const actual = Math.round(nextHp - s.hp);
    audio.playHeal();
    set({ hp: nextHp, maxHp: stats.maxHp, healFlash: 1.0 });
    get().spawnFloatingDamage({
      amount: actual > 0 ? actual : amount,
      text: `+${actual > 0 ? actual : amount} HP`,
      isCrit: false,
      isPlayerHit: false,
      isHeal: true,
      screenX: 50,
      screenY: 62,
    });
  },

  spawnFloatingDamage: (entry) => {
    const now = Date.now();
    const id = `dmg_${noticeSeq++}`;
    set((s) => ({
      floatingDamages: [
        ...s.floatingDamages.filter((d) => now - d.createdAt < 900).slice(-14),
        { ...entry, id, createdAt: now },
      ],
    }));
  },

  pushToast: (message, accent = '#cbd5e1') => {
    const now = Date.now();
    const id = `toast_${noticeSeq++}`;
    set((s) => ({
      toasts: [
        ...s.toasts.filter((t) => now - t.createdAt < 4000).slice(-3),
        { id, message, accent, createdAt: now },
      ],
    }));
  },

  triggerParryFlash: () => set({ parryFlash: 1.0 }),
}));
