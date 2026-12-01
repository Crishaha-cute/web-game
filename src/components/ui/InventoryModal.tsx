import { useMemo, useState } from 'react';
import { Backpack, FlaskConical, KeyRound, Shield, Sparkles, Swords, Trash2, X } from 'lucide-react';
import { useGameStore } from '../../game/store';
import { GameItem } from '../../game/types';
import { RARITY_CONFIG } from '../../game/items';

type FilterTab = 'all' | 'gear' | 'consumable';

function StatDiffRow({
  label,
  val,
  equippedVal,
  isPercent = false,
}: {
  label: string;
  val: number;
  equippedVal: number;
  isPercent?: boolean;
}) {
  if (val === 0 && equippedVal === 0) return null;
  const diff = val - equippedVal;
  const fmt = (n: number) => (isPercent ? `${Math.round(n * 100)}%` : `${Math.round(n)}`);
  const fmtDiff = (n: number) =>
    isPercent ? `${n > 0 ? '+' : ''}${Math.round(n * 100)}%` : `${n > 0 ? '+' : ''}${Math.round(n)}`;

  return (
    <div className="flex items-center justify-between text-xs font-mono-num py-1 border-b border-slate-800/70">
      <span className="text-slate-400">{label}</span>
      <div className="flex items-center gap-2">
        <span className="text-slate-100">{fmt(val)}</span>
        {Math.abs(diff) > 0.001 && (
          <span className={diff > 0 ? 'text-emerald-400' : 'text-rose-400'}>
            ({fmtDiff(diff)})
          </span>
        )}
      </div>
    </div>
  );
}

function ItemIcon({ category, color }: { category: GameItem['category']; color: string }) {
  const cls = 'w-4 h-4 shrink-0';
  if (category === 'weapon') return <Swords className={cls} style={{ color }} />;
  if (category === 'armor') return <Shield className={cls} style={{ color }} />;
  if (category === 'artifact') return <Sparkles className={cls} style={{ color }} />;
  if (category === 'key') return <KeyRound className={cls} style={{ color }} />;
  return <FlaskConical className={cls} style={{ color }} />;
}

export function InventoryModal() {
  const phase = useGameStore((s) => s.phase);
  const level = useGameStore((s) => s.level);
  const gold = useGameStore((s) => s.gold);
  const hp = useGameStore((s) => s.hp);
  const equippedWeapon = useGameStore((s) => s.equippedWeapon);
  const equippedArmor = useGameStore((s) => s.equippedArmor);
  const equippedArtifact = useGameStore((s) => s.equippedArtifact);
  const inventory = useGameStore((s) => s.inventory);
  const getComputedStats = useGameStore((s) => s.getComputedStats);
  const equipItem = useGameStore((s) => s.equipItem);
  const useConsumable = useGameStore((s) => s.useConsumable);
  const dropItem = useGameStore((s) => s.dropItem);
  const setPhase = useGameStore((s) => s.setPhase);

  const [filter, setFilter] = useState<FilterTab>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    return inventory.filter((item) => {
      if (filter === 'gear') {
        return item.category === 'weapon' || item.category === 'armor' || item.category === 'artifact';
      }
      if (filter === 'consumable') {
        return item.category === 'consumable' || item.category === 'key';
      }
      return true;
    });
  }, [inventory, filter]);

  if (phase !== 'inventory') return null;

  const stats = getComputedStats();
  const selectedItem =
    inventory.find((i) => i.id === selectedId) ?? filteredItems[0] ?? null;

  const comparisonTarget: GameItem | null =
    selectedItem?.category === 'weapon'
      ? equippedWeapon
      : selectedItem?.category === 'armor'
        ? equippedArmor
        : selectedItem?.category === 'artifact'
          ? equippedArtifact
          : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-2.5 sm:p-6">
      <div className="w-full max-w-5xl max-h-[92dvh] bg-[#0b0e17] border border-slate-700/80 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 sm:py-4 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <Backpack className="w-5 h-5 text-sky-400 shrink-0" />
            <h2 className="font-display text-base sm:text-xl font-bold tracking-wide text-slate-100">
              Inventory & Equipment
            </h2>
            <span className="text-xs text-slate-400 font-mono-num ml-1">
              Lvl {level} · {gold}g
            </span>
          </div>
          <button
            onClick={() => setPhase('playing')}
            className="h-9 px-3 bg-[#151a28] hover:bg-[#1e263a] border border-slate-700 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* 3-Column Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 flex-1 min-h-0 overflow-y-auto md:overflow-hidden">
          {/* LEFT COLUMN: Equipped Gear & Computed Character Stats */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-800 p-3.5 sm:p-5 flex flex-col gap-4 overflow-y-auto">
            <div>
              <h3 className="text-xs font-semibold text-slate-400 tracking-wide mb-3">
                Equipped Gear
              </h3>
              <div className="flex flex-col gap-2.5">
                {[
                  { label: 'Weapon', item: equippedWeapon },
                  { label: 'Armor', item: equippedArmor },
                  { label: 'Artifact', item: equippedArtifact },
                ].map(({ label, item }) => {
                  const r = item ? RARITY_CONFIG[item.rarity] : null;
                  return (
                    <div
                      key={label}
                      className="p-3 bg-[#111522] border"
                      style={{ borderColor: r ? r.border : '#1e293b' }}
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                        <span>{label}</span>
                        {r && <span style={{ color: r.color }}>{r.label}</span>}
                      </div>
                      {item ? (
                        <div className="flex items-center gap-2">
                          <ItemIcon category={item.category} color={r!.color} />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-100 truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] font-mono-num text-slate-400">
                              {[
                                item.stats.attack ? `+${item.stats.attack} ATK` : null,
                                item.stats.defense ? `+${item.stats.defense} DEF` : null,
                                item.stats.maxHp ? `+${item.stats.maxHp} HP` : null,
                                item.stats.critChance
                                  ? `+${Math.round(item.stats.critChance * 100)}% CRIT`
                                  : null,
                                item.stats.lifesteal ? `+${item.stats.lifesteal} Drain` : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-500">Empty slot</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Total Player Stats */}
            <div className="pt-4 border-t border-slate-800">
              <h3 className="text-xs font-semibold text-slate-400 tracking-wide mb-2.5">
                Total Character Stats
              </h3>
              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs font-mono-num">
                <div className="flex justify-between">
                  <span className="text-slate-400">Health</span>
                  <span className="text-rose-400">
                    {Math.ceil(hp)}/{stats.maxHp}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Attack</span>
                  <span className="text-slate-100">{stats.attack}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Defense</span>
                  <span className="text-sky-300">{stats.defense}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Crit</span>
                  <span className="text-amber-300">{Math.round(stats.critChance * 100)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Move Spd</span>
                  <span className="text-slate-100">{Math.round(stats.moveSpeed * 100)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Atk Spd</span>
                  <span className="text-slate-100">{Math.round(stats.attackSpeed * 100)}%</span>
                </div>
                {stats.lifesteal > 0 && (
                  <div className="flex justify-between col-span-2">
                    <span className="text-slate-400">Lifesteal</span>
                    <span className="text-emerald-400">+{stats.lifesteal} HP / hit</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* CENTER COLUMN: Filterable Inventory Grid */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-800 p-3.5 sm:p-5 flex flex-col min-h-0">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs text-slate-400 font-mono-num">
                Pack ({inventory.length} items)
              </span>
              <div className="flex items-center gap-1 p-0.5 bg-[#121624] border border-slate-800">
                {(['all', 'gear', 'consumable'] as FilterTab[]).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setFilter(tab)}
                    className={`px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      filter === tab
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {tab === 'all' ? 'All' : tab === 'gear' ? 'Gear' : 'Items'}
                  </button>
                ))}
              </div>
            </div>

            {filteredItems.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-500 py-12 text-center">
                No items in this category. Open dungeon chests or defeat enemies for loot.
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
                {filteredItems.map((item) => {
                  const r = RARITY_CONFIG[item.rarity];
                  const isSel = selectedItem?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left p-3 border transition-colors cursor-pointer ${
                        isSel ? 'bg-[#182034]' : 'bg-[#101420] hover:bg-[#151b2c]'
                      }`}
                      style={{
                        borderColor: isSel ? r.color : r.border,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <ItemIcon category={item.category} color={r.color} />
                          <span className="text-sm font-semibold text-slate-100 truncate">
                            {item.name}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium shrink-0" style={{ color: r.color }}>
                          {r.label}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400 font-mono-num">
                        {item.category === 'consumable'
                          ? `Restores ${item.stats.healAmount} HP`
                          : item.category === 'key'
                            ? 'Unlocks sealed vault doors'
                            : [
                                item.stats.attack ? `ATK ${item.stats.attack}` : null,
                                item.stats.defense ? `DEF ${item.stats.defense}` : null,
                                item.stats.maxHp ? `HP +${item.stats.maxHp}` : null,
                                item.stats.critChance
                                  ? `CRIT +${Math.round(item.stats.critChance * 100)}%`
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: Item Inspector & Stat Comparison */}
          <div className="md:col-span-4 p-3.5 sm:p-5 flex flex-col justify-between overflow-y-auto">
            {selectedItem ? (
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span
                    className="font-semibold"
                    style={{ color: RARITY_CONFIG[selectedItem.rarity].color }}
                  >
                    {RARITY_CONFIG[selectedItem.rarity].label}{' '}
                    {selectedItem.category.charAt(0).toUpperCase() + selectedItem.category.slice(1)}
                  </span>
                  <span className="font-mono-num text-amber-400">{selectedItem.value} Gold</span>
                </div>
                <h3 className="font-display text-lg font-bold text-slate-100">
                  {selectedItem.name}
                </h3>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                  {selectedItem.description}
                </p>

                {/* Comparison Section */}
                {selectedItem.category !== 'consumable' && selectedItem.category !== 'key' && (
                  <div className="mt-5">
                    <div className="text-xs font-semibold text-slate-300 mb-2">
                      {comparisonTarget
                        ? `Comparison vs ${comparisonTarget.name}`
                        : 'Item Statistics'}
                    </div>
                    <StatDiffRow
                      label="Attack Damage"
                      val={selectedItem.stats.attack ?? 0}
                      equippedVal={comparisonTarget?.stats.attack ?? 0}
                    />
                    <StatDiffRow
                      label="Defense"
                      val={selectedItem.stats.defense ?? 0}
                      equippedVal={comparisonTarget?.stats.defense ?? 0}
                    />
                    <StatDiffRow
                      label="Max Health"
                      val={selectedItem.stats.maxHp ?? 0}
                      equippedVal={comparisonTarget?.stats.maxHp ?? 0}
                    />
                    <StatDiffRow
                      label="Crit Chance"
                      val={selectedItem.stats.critChance ?? 0}
                      equippedVal={comparisonTarget?.stats.critChance ?? 0}
                      isPercent
                    />
                    <StatDiffRow
                      label="Attack Speed"
                      val={selectedItem.stats.attackSpeed ?? 0}
                      equippedVal={comparisonTarget?.stats.attackSpeed ?? 0}
                      isPercent
                    />
                    <StatDiffRow
                      label="Move Speed"
                      val={selectedItem.stats.speed ?? 0}
                      equippedVal={comparisonTarget?.stats.speed ?? 0}
                      isPercent
                    />
                    <StatDiffRow
                      label="Lifesteal"
                      val={selectedItem.stats.lifesteal ?? 0}
                      equippedVal={comparisonTarget?.stats.lifesteal ?? 0}
                    />
                  </div>
                )}

                {selectedItem.category === 'consumable' && (
                  <div className="mt-5 p-3 bg-[#111522] border border-emerald-800/60 text-xs text-emerald-300 font-mono-num">
                    Immediate Heal: +{selectedItem.stats.healAmount ?? 40} HP
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-500">Select an item to inspect its statistics.</div>
            )}

            {/* Action Buttons */}
            {selectedItem && (
              <div className="mt-6 pt-4 border-t border-slate-800 flex items-center gap-2.5">
                {(selectedItem.category === 'weapon' ||
                  selectedItem.category === 'armor' ||
                  selectedItem.category === 'artifact') && (
                  <button
                    onClick={() => equipItem(selectedItem.id)}
                    className="flex-1 py-2.5 px-4 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs tracking-wide cursor-pointer"
                  >
                    Equip
                  </button>
                )}

                {selectedItem.category === 'consumable' && (
                  <button
                    onClick={() => useConsumable(selectedItem.id)}
                    className="flex-1 py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs tracking-wide cursor-pointer"
                  >
                    Drink Potion
                  </button>
                )}

                <button
                  onClick={() => dropItem(selectedItem.id)}
                  className="py-2.5 px-3.5 bg-[#181d2c] hover:bg-rose-950/70 border border-slate-700 hover:border-rose-600 text-slate-300 hover:text-rose-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Drop</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
