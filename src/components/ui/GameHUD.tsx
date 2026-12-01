import { useEffect } from 'react';
import {
  Backpack,
  Eye,
  Hand,
  KeyRound,
  Pause,
  Shield,
  Sparkles,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useGameStore } from '../../game/store';
import { RARITY_CONFIG } from '../../game/items';
import { useMobileDevice } from '../../game/useMobileDevice';
import { Minimap } from './Minimap';

export function GameHUD() {
  const phase = useGameStore((s) => s.phase);
  const floor = useGameStore((s) => s.floor);
  const dungeon = useGameStore((s) => s.dungeon);
  const hp = useGameStore((s) => s.hp);
  const maxHp = useGameStore((s) => s.maxHp);
  const stamina = useGameStore((s) => s.stamina);
  const maxStamina = useGameStore((s) => s.maxStamina);
  const xp = useGameStore((s) => s.xp);
  const xpToNext = useGameStore((s) => s.xpToNext);
  const level = useGameStore((s) => s.level);
  const gold = useGameStore((s) => s.gold);
  const equippedWeapon = useGameStore((s) => s.equippedWeapon);
  const inventory = useGameStore((s) => s.inventory);
  const interactPrompt = useGameStore((s) => s.interactPrompt);
  const activeBoss = useGameStore((s) => s.activeBoss);
  const floatingDamages = useGameStore((s) => s.floatingDamages);
  const toasts = useGameStore((s) => s.toasts);
  const thirdPerson = useGameStore((s) => s.thirdPerson);
  const pointerLocked = useGameStore((s) => s.pointerLocked);
  const muted = useGameStore((s) => s.muted);
  const damageFlash = useGameStore((s) => s.damageFlash);
  const parryFlash = useGameStore((s) => s.parryFlash);
  const healFlash = useGameStore((s) => s.healFlash);

  const toggleInventory = useGameStore((s) => s.toggleInventory);
  const toggleThirdPerson = useGameStore((s) => s.toggleThirdPerson);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setPhase = useGameStore((s) => s.setPhase);
  const useConsumable = useGameStore((s) => s.useConsumable);

  const { showTouchControls, showRotateOverlay, viewportHeight } = useMobileDevice();

  // Decay screen edge combat flashes smoothly
  useEffect(() => {
    if (damageFlash <= 0 && parryFlash <= 0 && healFlash <= 0) return;
    const timer = window.setInterval(() => {
      const s = useGameStore.getState();
      if (s.damageFlash > 0 || s.parryFlash > 0 || s.healFlash > 0) {
        useGameStore.setState({
          damageFlash: Math.max(0, s.damageFlash - 0.14),
          parryFlash: Math.max(0, s.parryFlash - 0.14),
          healFlash: Math.max(0, s.healFlash - 0.14),
        });
      }
    }, 35);
    return () => clearInterval(timer);
  }, [damageFlash > 0, parryFlash > 0, healFlash > 0]);

  if (phase !== 'playing' || showRotateOverlay) return null;

  const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));
  const stamPct = Math.max(0, Math.min(100, (stamina / Math.max(1, maxStamina)) * 100));
  const xpPct = Math.max(0, Math.min(100, (xp / Math.max(1, xpToNext)) * 100));
  const keyCount = inventory.filter((i) => i.category === 'key').length;
  const potionCount = inventory.filter((i) => i.category === 'consumable').length;
  const weaponRarity = RARITY_CONFIG[equippedWeapon.rarity];
  const now = Date.now();
  const visibleToasts = toasts.filter((t) => now - t.createdAt < 4000);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden">
      {/* Screen-Edge Combat Vignettes */}
      {damageFlash > 0 && (
        <div
          className="absolute inset-0 transition-opacity duration-75"
          style={{
            opacity: damageFlash * 0.65,
            boxShadow: 'inset 0 0 110px 28px rgba(220, 38, 38, 0.85)',
          }}
        />
      )}
      {parryFlash > 0 && (
        <div
          className="absolute inset-0 transition-opacity duration-75"
          style={{
            opacity: parryFlash * 0.6,
            boxShadow: 'inset 0 0 90px 20px rgba(56, 189, 248, 0.85)',
          }}
        />
      )}
      {healFlash > 0 && (
        <div
          className="absolute inset-0 transition-opacity duration-75"
          style={{
            opacity: healFlash * 0.5,
            boxShadow: 'inset 0 0 90px 20px rgba(16, 185, 129, 0.75)',
          }}
        />
      )}

      {/* TOP-LEFT: Floor, Level/XP, Gold & Keys (+ Compact Vitals on Mobile Landscape) */}
      <div
        className="absolute flex flex-col gap-1"
        style={
          showTouchControls
            ? {
                top: 'max(10px, env(safe-area-inset-top))',
                left: 'max(14px, env(safe-area-inset-left))',
              }
            : { top: '16px', left: '20px' }
        }
      >
        <div className="flex items-baseline gap-2">
          <span
            className={`font-display font-bold tracking-wider text-slate-100 ${
              showTouchControls ? 'text-sm' : 'text-lg'
            }`}
          >
            Floor {floor}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-[11px] sm:text-xs font-medium text-slate-300">
            {dungeon.isBossFloor ? 'Boss Sanctum' : 'Deep Vaults'}
          </span>
          {showTouchControls && (
            <>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-[11px] font-mono-num text-amber-400">{gold}g</span>
              {keyCount > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-mono-num text-amber-300">
                  <KeyRound className="w-3 h-3" />
                  {keyCount}
                </span>
              )}
            </>
          )}
        </div>

        {showTouchControls ? (
          /* Mobile Landscape Compact Vitals Stack (leaves bottom-left 100% clear for joystick) */
          <div className="w-44 sm:w-52 bg-[#0b0e17]/82 border border-slate-700/65 px-2.5 py-2 flex flex-col gap-1.5">
            {/* Compact HP */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-mono-num leading-none mb-1">
                <span className="text-slate-300 font-semibold">HP</span>
                <span className="text-slate-100">
                  {Math.ceil(hp)}/{maxHp}
                </span>
              </div>
              <div className="w-full h-2 bg-[#181b26] overflow-hidden">
                <div
                  className="h-full bg-rose-600 transition-all duration-100"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>

            {/* Compact Stamina */}
            <div className="w-full h-1.5 bg-[#181b26] overflow-hidden">
              <div
                className="h-full bg-sky-400 transition-all duration-75"
                style={{ width: `${stamPct}%` }}
              />
            </div>

            {/* Compact Level + XP + Equipped Weapon */}
            <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num pt-0.5">
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-slate-300">Lv{level}</span>
                <div className="w-12 h-1 bg-[#181b26] overflow-hidden">
                  <div className="h-full bg-violet-400" style={{ width: `${xpPct}%` }} />
                </div>
              </div>
              <span className="truncate font-semibold" style={{ color: weaponRarity.color }}>
                {equippedWeapon.name}
              </span>
            </div>
          </div>
        ) : (
          /* Desktop Level/XP/Gold Row */
          <div className="flex items-center gap-3 text-xs font-mono-num text-slate-300">
            <span>Lvl {level}</span>
            <div className="w-28 h-1.5 bg-[#121622] border border-slate-700/70 overflow-hidden">
              <div
                className="h-full bg-violet-400 transition-transform origin-left duration-200"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <span className="text-amber-400">{gold} Gold</span>
            {keyCount > 0 && (
              <>
                <span className="text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <KeyRound className="w-3.5 h-3.5" />
                  {keyCount}
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* TOP-CENTER: Boss Health Bar + Brief Notifications */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 ${
          showTouchControls ? 'w-[min(320px,46vw)]' : 'w-[min(460px,78vw)]'
        }`}
        style={{
          top: showTouchControls ? 'max(10px, env(safe-area-inset-top))' : '16px',
        }}
      >
        {activeBoss && (
          <div
            className={`w-full bg-[#0b0e17]/90 border border-purple-500/50 ${
              showTouchControls ? 'px-3 py-1.5' : 'px-4 py-2.5'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5 truncate">
                <span
                  className={`font-display font-bold tracking-wide text-slate-100 ${
                    showTouchControls ? 'text-xs' : 'text-sm'
                  }`}
                >
                  {activeBoss.name}
                </span>
                {!showTouchControls && (
                  <span className="text-xs text-purple-300 truncate">{activeBoss.title}</span>
                )}
              </div>
              <span className="text-[11px] font-mono-num text-slate-300 shrink-0">
                {activeBoss.phase === 2 ? 'P2 · ' : ''}
                {Math.ceil(activeBoss.hp)}/{activeBoss.maxHp}
              </span>
            </div>
            <div className="mt-1 w-full h-2 bg-[#181224] border border-purple-900/70 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  activeBoss.phase === 2 ? 'bg-rose-500' : 'bg-purple-500'
                }`}
                style={{
                  width: `${Math.max(0, Math.min(100, (activeBoss.hp / Math.max(1, activeBoss.maxHp)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {visibleToasts.length > 0 && (
          <div className="flex flex-col items-center gap-1 mt-0.5">
            {visibleToasts.slice(showTouchControls ? -1 : -2).map((toast) => (
              <div
                key={toast.id}
                className={`bg-[#0b0e17]/88 border border-slate-700/60 font-medium tracking-wide text-center ${
                  showTouchControls ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
                }`}
                style={{ color: toast.accent || '#e2e8f0' }}
              >
                {toast.message}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* TOP-RIGHT: Minimap (+ Desktop Action Row when not in touch mode) */}
      {showTouchControls ? (
        viewportHeight >= 340 && (
          <div
            className="absolute"
            style={{
              top: 'max(60px, calc(env(safe-area-inset-top) + 52px))',
              right: 'max(14px, env(safe-area-inset-right))',
            }}
          >
            <Minimap size={viewportHeight >= 460 ? 104 : 80} />
          </div>
        )
      ) : (
        <div className="absolute top-4 right-5 flex flex-col items-end gap-2">
          <Minimap size={144} />
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              onClick={toggleInventory}
              title="Inventory (I)"
              className="h-8 px-2.5 bg-[#0c101a]/92 hover:bg-[#171f33] border border-slate-700/70 text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Backpack className="w-3.5 h-3.5 text-sky-400" />
              <span>Bag (I)</span>
            </button>
            <button
              onClick={toggleThirdPerson}
              title="Toggle Camera View (V)"
              className="h-8 px-2 bg-[#0c101a]/92 hover:bg-[#171f33] border border-slate-700/70 text-slate-300 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{thirdPerson ? '3P' : '1P'}</span>
            </button>
            <button
              onClick={toggleMute}
              title="Toggle Sound (M)"
              className="h-8 w-8 bg-[#0c101a]/92 hover:bg-[#171f33] border border-slate-700/70 text-slate-300 inline-flex items-center justify-center cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => setPhase('paused')}
              title="Pause (Esc)"
              className="h-8 w-8 bg-[#0c101a]/92 hover:bg-[#171f33] border border-slate-700/70 text-slate-300 inline-flex items-center justify-center cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* CENTER: Minimal Precision Reticle & Interaction Prompt */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        {/* Crisp 4-tick diamond reticle */}
        <svg width="24" height="24" viewBox="0 0 24 24" className="opacity-85">
          <line x1="12" y1="4" x2="12" y2="8.5" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="12" y1="15.5" x2="12" y2="20" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="4" y1="12" x2="8.5" y2="12" stroke="#e2e8f0" strokeWidth="1.5" />
          <line x1="15.5" y1="12" x2="20" y2="12" stroke="#e2e8f0" strokeWidth="1.5" />
          <circle cx="12" cy="12" r="1.4" fill="#38bdf8" />
        </svg>

        {interactPrompt && (
          <div className="mt-4 px-3 py-1.5 bg-[#0b0e17]/92 border border-slate-600/80 text-center">
            <div className="flex items-center justify-center gap-2 text-xs font-semibold text-slate-100 whitespace-nowrap">
              {showTouchControls ? (
                <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-400/70 text-amber-300 inline-flex items-center">
                  <Hand className="w-3.5 h-3.5" />
                </span>
              ) : (
                <span className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 font-mono-num text-[11px] text-amber-300">
                  E
                </span>
              )}
              <span className={interactPrompt.locked ? 'text-rose-300' : 'text-slate-100'}>
                {interactPrompt.label}
              </span>
            </div>
            {interactPrompt.sublabel && (
              <div className="mt-0.5 text-[11px] text-slate-400">{interactPrompt.sublabel}</div>
            )}
          </div>
        )}
      </div>

      {/* FLOATING DAMAGE & PARRY NUMBERS */}
      {floatingDamages.map((d) => (
        <div
          key={d.id}
          className="absolute animate-dmg-float font-mono-num font-bold tracking-tight"
          style={{
            left: `${d.screenX}%`,
            top: `${d.screenY}%`,
            color: d.isHeal
              ? '#34d399'
              : d.isPlayerHit
                ? '#f87171'
                : d.isCrit
                  ? '#fbbf24'
                  : '#f8fafc',
            fontSize: d.isCrit ? '1.3rem' : '1.02rem',
            textShadow: '0 2px 6px rgba(0,0,0,0.9)',
          }}
        >
          {d.text ?? (d.isCrit ? `${d.amount}!` : `${d.amount}`)}
        </div>
      ))}

      {/* DESKTOP BOTTOM PANELS (Hidden in touch mode so joystick & action cluster have unobstructed space) */}
      {!showTouchControls && (
        <>
          {/* BOTTOM-LEFT: Health, Stamina & Quick Potion */}
          <div className="absolute bottom-5 left-5 flex items-end gap-3">
            <div className="w-60 bg-[#0b0e17]/90 border border-slate-700/70 p-3 flex flex-col gap-2">
              {/* Health Bar */}
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-300">Health</span>
                  <span className="font-mono-num font-semibold text-slate-100">
                    {Math.ceil(hp)} / {maxHp}
                  </span>
                </div>
                <div className="w-full h-2.5 bg-[#181b26] border border-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-rose-600 transition-all duration-100"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
              </div>

              {/* Stamina Bar */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-400">Stamina</span>
                  <span className="font-mono-num text-slate-300">{Math.round(stamina)}</span>
                </div>
                <div className="w-full h-1.5 bg-[#181b26] overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-all duration-75"
                    style={{ width: `${stamPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Quick Potion Slot */}
            <button
              onClick={() => useConsumable()}
              className="pointer-events-auto h-[68px] w-16 bg-[#0b0e17]/90 hover:bg-[#171d2e] border border-slate-700/70 flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              title="Drink Health Potion (Q)"
            >
              <span className="text-[10px] font-mono-num text-slate-400">[Q]</span>
              <span className="font-mono-num text-base font-bold text-rose-400">{potionCount}</span>
              <span className="text-[10px] text-slate-300">Potion</span>
            </button>
          </div>

          {/* BOTTOM-CENTER: Subtle Pointer-Lock Prompt when mouse unlocked */}
          {!pointerLocked && (
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 bg-[#0b0e17]/88 border border-slate-700/70 text-[11px] text-slate-300 whitespace-nowrap">
              Click dungeon to lock mouse look · LMB Attack · RMB Block · Space Dodge · E Interact
            </div>
          )}

          {/* BOTTOM-RIGHT: Equipped Weapon & Combat Mode */}
          <div className="absolute bottom-5 right-5 bg-[#0b0e17]/90 border border-slate-700/70 px-3.5 py-2.5 flex items-center gap-3">
            <div className="flex flex-col items-end">
              <div
                className="flex items-center gap-1.5 text-xs font-semibold"
                style={{ color: weaponRarity.color }}
              >
                {equippedWeapon.weaponStyle === 'staff' ? (
                  <Sparkles className="w-3.5 h-3.5" />
                ) : (
                  <Swords className="w-3.5 h-3.5" />
                )}
                <span>{equippedWeapon.name}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400 font-mono-num">
                <span>{equippedWeapon.stats.attack ?? 0} ATK</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Shield className="w-3 h-3 text-sky-400" />
                  {equippedWeapon.weaponStyle === 'staff' ? 'RMB Focus' : 'RMB Block / Parry'}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
