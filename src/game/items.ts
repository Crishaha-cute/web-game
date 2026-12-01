import { GameItem, Rarity, UpgradeOption, WeaponStyle } from './types';

export const RARITY_CONFIG: Record<
  Rarity,
  { label: string; color: string; bg: string; border: string; mult: number; glow: string }
> = {
  common: {
    label: 'Common',
    color: '#cbd5e1',
    bg: '#1c212e',
    border: '#334155',
    mult: 1.0,
    glow: '#94a3b8',
  },
  uncommon: {
    label: 'Uncommon',
    color: '#34d399',
    bg: '#112622',
    border: '#10b981',
    mult: 1.25,
    glow: '#34d399',
  },
  rare: {
    label: 'Rare',
    color: '#38bdf8',
    bg: '#0f2238',
    border: '#0284c7',
    mult: 1.55,
    glow: '#38bdf8',
  },
  epic: {
    label: 'Epic',
    color: '#c084fc',
    bg: '#231438',
    border: '#9333ea',
    mult: 1.95,
    glow: '#a855f7',
  },
  legendary: {
    label: 'Legendary',
    color: '#fbbf24',
    bg: '#33220c',
    border: '#d97706',
    mult: 2.5,
    glow: '#f59e0b',
  },
};

let itemIdCounter = 1;
const nextItemId = (prefix: string) => `${prefix}_${Date.now()}_${itemIdCounter++}`;

const WEAPON_TEMPLATES: Array<{
  baseName: string;
  style: WeaponStyle;
  baseAtk: number;
  atkSpeed: number;
  crit: number;
  range: number;
  color: string;
  accent: string;
  desc: string;
}> = [
  {
    baseName: 'Iron Longsword',
    style: 'sword',
    baseAtk: 15,
    atkSpeed: 0,
    crit: 0.06,
    range: 3.1,
    color: '#cbd5e1',
    accent: '#38bdf8',
    desc: 'Balanced dungeon steel forged for decisive thrusts and clean parries.',
  },
  {
    baseName: 'Shadow Fang',
    style: 'dagger',
    baseAtk: 12,
    atkSpeed: 0.28,
    crit: 0.18,
    range: 2.5,
    color: '#64748b',
    accent: '#a855f7',
    desc: 'Razor-edged dark steel built for blinding strikes and lethal criticals.',
  },
  {
    baseName: 'Obsidian Cleaver',
    style: 'axe',
    baseAtk: 22,
    atkSpeed: -0.15,
    crit: 0.1,
    range: 3.2,
    color: '#475569',
    accent: '#f97316',
    desc: 'Heavy jagged waraxe that shatters bone and armor with overwhelming force.',
  },
  {
    baseName: 'Runic Greatsword',
    style: 'greatsword',
    baseAtk: 24,
    atkSpeed: -0.18,
    crit: 0.12,
    range: 3.7,
    color: '#94a3b8',
    accent: '#38bdf8',
    desc: 'An elongated two-handed blade etched with ancient abyssal wards.',
  },
  {
    baseName: 'Astral Conduit',
    style: 'staff',
    baseAtk: 17,
    atkSpeed: 0.05,
    crit: 0.14,
    range: 14.0,
    color: '#312e81',
    accent: '#c084fc',
    desc: 'Channels arcane bolts at range while still capable of close-quarters shock.',
  },
];

const ARMOR_TEMPLATES = [
  {
    baseName: 'Warden Mail',
    baseDef: 5,
    baseHp: 20,
    speed: 0,
    color: '#475569',
    accent: '#38bdf8',
    desc: 'Interlocking blackened steel links built to weather dungeon blades.',
  },
  {
    baseName: 'Shadowstalker Cloak',
    baseDef: 3,
    baseHp: 12,
    speed: 0.09,
    color: '#1e293b',
    accent: '#a855f7',
    desc: 'Featherlight woven mantle favoring swift dodges over raw plating.',
  },
  {
    baseName: 'Obsidian Bulwark',
    baseDef: 9,
    baseHp: 38,
    speed: -0.04,
    color: '#334155',
    accent: '#f59e0b',
    desc: 'Heavy forged plate capable of turning aside a guardian’s halberd.',
  },
  {
    baseName: 'Aether Vestments',
    baseDef: 6,
    baseHp: 26,
    speed: 0.04,
    color: '#1e1b4b',
    accent: '#60a5fa',
    desc: 'Runic cloth reinforced with crystalline thread that absorbs arcane blows.',
  },
];

const ARTIFACT_TEMPLATES = [
  {
    baseName: 'Signet of Blood',
    stats: { attack: 4, lifesteal: 3 },
    color: '#991b1b',
    accent: '#f43f5e',
    desc: 'Draws vital essence from every enemy struck down in combat.',
  },
  {
    baseName: 'Chrono Shard',
    stats: { attackSpeed: 0.14, speed: 0.08 },
    color: '#0369a1',
    accent: '#38bdf8',
    desc: 'An icy blue prism that hastens reflexes and weapon recovery.',
  },
  {
    baseName: 'Voidheart Amulet',
    stats: { critChance: 0.12, attack: 5 },
    color: '#581c87',
    accent: '#c084fc',
    desc: 'Pulses with abyssal energy, sharpening lethal precision.',
  },
  {
    baseName: 'Titan Stone',
    stats: { maxHp: 30, defense: 5 },
    color: '#78350f',
    accent: '#fbbf24',
    desc: 'Dense relic of the deep vaults that fortifies flesh like granite.',
  },
];

const RARITY_PREFIXES: Record<Rarity, string[]> = {
  common: ['Worn', 'Tempered', 'Ironbound', 'Forged'],
  uncommon: ['Honed', 'Vanguard', 'Cursed', 'Gilded'],
  rare: ['Runic', 'Frostforged', 'Abyssal', 'Azure'],
  epic: ['Voidwoven', 'Sovereign', 'Astral', 'Bloodforged'],
  legendary: ['Zero-Forged', 'Eternity', 'Godslayer', 'Cataclysm'],
};

export function rollRarity(floor: number, source: 'enemy' | 'chest' | 'boss'): Rarity {
  const r = Math.random();
  const floorBoost = Math.min(0.28, (floor - 1) * 0.055);
  if (source === 'boss') {
    if (r < 0.42 + floorBoost * 0.5) return 'legendary';
    return 'epic';
  }
  if (source === 'chest') {
    if (r < 0.1 + floorBoost * 0.4) return 'legendary';
    if (r < 0.34 + floorBoost * 0.6) return 'epic';
    if (r < 0.7 + floorBoost * 0.4) return 'rare';
    return 'uncommon';
  }
  // enemy drop
  if (r < 0.03 + floorBoost * 0.2) return 'legendary';
  if (r < 0.12 + floorBoost * 0.35) return 'epic';
  if (r < 0.32 + floorBoost * 0.4) return 'rare';
  if (r < 0.64) return 'uncommon';
  return 'common';
}

export function createStarterWeapon(): GameItem {
  return {
    id: 'starter_sword',
    name: 'Warden’s Shortblade',
    category: 'weapon',
    rarity: 'common',
    weaponStyle: 'sword',
    description: 'A dependable dungeon-forged blade with a rune-etched fuller.',
    stats: {
      attack: 14,
      critChance: 0.08,
      attackSpeed: 0.05,
      range: 3.1,
    },
    value: 25,
    color: '#cbd5e1',
    accentColor: '#38bdf8',
    floorFound: 1,
  };
}

export function createHealthPotion(floor: number, rarity: Rarity = 'common'): GameItem {
  const isGreater = rarity === 'rare' || rarity === 'epic' || rarity === 'legendary' || floor >= 3;
  const healAmount = isGreater ? 65 + floor * 8 : 40 + floor * 5;
  return {
    id: nextItemId('pot'),
    name: isGreater ? 'Greater Crimson Elixir' : 'Crimson Health Potion',
    category: 'consumable',
    rarity: isGreater ? 'rare' : 'uncommon',
    description: `Restores ${healAmount} Health immediately upon consumption.`,
    stats: { healAmount },
    value: isGreater ? 45 : 25,
    color: '#ef4444',
    accentColor: '#fca5a5',
    floorFound: floor,
  };
}

export function createDungeonKey(floor: number): GameItem {
  return {
    id: nextItemId('key'),
    name: 'Ancient Vault Key',
    category: 'key',
    rarity: 'rare',
    description: 'Unlocks sealed dungeon doors and ornate ironbound treasure chests.',
    stats: {},
    value: 60,
    color: '#f59e0b',
    accentColor: '#fde68a',
    floorFound: floor,
  };
}

export function generateProceduralItem(
  floor: number,
  source: 'enemy' | 'chest' | 'boss',
  forcedCategory?: 'weapon' | 'armor' | 'artifact' | 'consumable',
  forcedRarity?: Rarity
): GameItem {
  const rarity = forcedRarity ?? rollRarity(floor, source);
  const mult = RARITY_CONFIG[rarity].mult * (1 + (floor - 1) * 0.22);
  const prefixes = RARITY_PREFIXES[rarity];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];

  let category = forcedCategory;
  if (!category) {
    const roll = Math.random();
    if (source === 'boss') {
      category = roll < 0.5 ? 'weapon' : roll < 0.8 ? 'armor' : 'artifact';
    } else if (roll < 0.34) {
      category = 'weapon';
    } else if (roll < 0.62) {
      category = 'armor';
    } else if (roll < 0.8) {
      category = 'artifact';
    } else {
      category = 'consumable';
    }
  }

  if (category === 'consumable') {
    return createHealthPotion(floor, rarity);
  }

  if (category === 'weapon') {
    const tpl = WEAPON_TEMPLATES[Math.floor(Math.random() * WEAPON_TEMPLATES.length)];
    const atk = Math.round(tpl.baseAtk * mult);
    const crit = Number(Math.min(0.45, tpl.crit + (RARITY_CONFIG[rarity].mult - 1) * 0.08).toFixed(2));
    const atkSpd = Number((tpl.atkSpeed + (RARITY_CONFIG[rarity].mult - 1) * 0.06).toFixed(2));
    return {
      id: nextItemId('wpn'),
      name: `${prefix} ${tpl.baseName}`,
      category: 'weapon',
      rarity,
      weaponStyle: tpl.style,
      description: tpl.desc,
      stats: {
        attack: atk,
        critChance: crit,
        attackSpeed: atkSpd,
        range: tpl.range,
        lifesteal: rarity === 'legendary' ? Math.max(3, Math.round(floor * 2)) : undefined,
      },
      value: Math.round(40 * mult),
      color: tpl.color,
      accentColor: rarity === 'legendary' ? '#fbbf24' : rarity === 'epic' ? '#c084fc' : tpl.accent,
      floorFound: floor,
    };
  }

  if (category === 'armor') {
    const tpl = ARMOR_TEMPLATES[Math.floor(Math.random() * ARMOR_TEMPLATES.length)];
    return {
      id: nextItemId('arm'),
      name: `${prefix} ${tpl.baseName}`,
      category: 'armor',
      rarity,
      description: tpl.desc,
      stats: {
        defense: Math.round(tpl.baseDef * mult),
        maxHp: Math.round(tpl.baseHp * mult),
        speed: tpl.speed !== 0 ? tpl.speed : undefined,
      },
      value: Math.round(38 * mult),
      color: tpl.color,
      accentColor: RARITY_CONFIG[rarity].glow,
      floorFound: floor,
    };
  }

  const tpl = ARTIFACT_TEMPLATES[Math.floor(Math.random() * ARTIFACT_TEMPLATES.length)];
  const scaledStats: GameItem['stats'] = {};
  if (tpl.stats.attack) scaledStats.attack = Math.round(tpl.stats.attack * mult);
  if (tpl.stats.defense) scaledStats.defense = Math.round(tpl.stats.defense * mult);
  if (tpl.stats.maxHp) scaledStats.maxHp = Math.round(tpl.stats.maxHp * mult);
  if (tpl.stats.lifesteal) scaledStats.lifesteal = Math.max(2, Math.round(tpl.stats.lifesteal * mult * 0.7));
  if (tpl.stats.critChance) {
    scaledStats.critChance = Number(Math.min(0.3, tpl.stats.critChance * (0.85 + RARITY_CONFIG[rarity].mult * 0.25)).toFixed(2));
  }
  if (tpl.stats.attackSpeed) {
    scaledStats.attackSpeed = Number(Math.min(0.35, tpl.stats.attackSpeed * (0.85 + RARITY_CONFIG[rarity].mult * 0.2)).toFixed(2));
  }
  if (tpl.stats.speed) {
    scaledStats.speed = Number(Math.min(0.22, tpl.stats.speed * (0.85 + RARITY_CONFIG[rarity].mult * 0.2)).toFixed(2));
  }

  return {
    id: nextItemId('art'),
    name: `${prefix} ${tpl.baseName}`,
    category: 'artifact',
    rarity,
    description: tpl.desc,
    stats: scaledStats,
    value: Math.round(55 * mult),
    color: tpl.color,
    accentColor: RARITY_CONFIG[rarity].glow,
    floorFound: floor,
  };
}

export function rollUpgradeOptions(level: number): UpgradeOption[] {
  const pool: UpgradeOption[] = [
    {
      id: `upg_atk_${level}`,
      title: 'Brutal Strikes',
      subtitle: 'Hone every strike to carve deeper through bone and stone.',
      statLabel: '+6 Attack Damage',
      kind: 'attack',
      value: 6,
    },
    {
      id: `upg_hp_${level}`,
      title: 'Titan Vitality',
      subtitle: 'Fortify your lifeblood and restore health immediately.',
      statLabel: '+28 Max Health & Heal',
      kind: 'maxHp',
      value: 28,
    },
    {
      id: `upg_spd_${level}`,
      title: 'Phantom Stride',
      subtitle: 'Move swifter across dungeon flagstones and evade hazards.',
      statLabel: '+10% Movement Speed',
      kind: 'speed',
      value: 0.1,
    },
    {
      id: `upg_def_${level}`,
      title: 'Iron Bulwark',
      subtitle: 'Harden your stance against physical and arcane assaults.',
      statLabel: '+5 Defense',
      kind: 'defense',
      value: 5,
    },
    {
      id: `upg_crit_${level}`,
      title: 'Keen Edge',
      subtitle: 'Expose weak points for devastating critical blows.',
      statLabel: '+8% Critical Chance',
      kind: 'crit',
      value: 0.08,
    },
    {
      id: `upg_aspd_${level}`,
      title: 'Swift Mastery',
      subtitle: 'Accelerate weapon recovery between melee swings and casts.',
      statLabel: '+14% Attack Speed',
      kind: 'attackSpeed',
      value: 0.14,
    },
  ];

  // Shuffle and pick 3
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}
