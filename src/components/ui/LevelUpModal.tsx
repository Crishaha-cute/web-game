import { useEffect } from 'react';
import { Flame, Heart, Shield, Sparkles, Wind, Zap } from 'lucide-react';
import { useGameStore } from '../../game/store';
import { UpgradeOption } from '../../game/types';

function UpgradeIcon({ kind }: { kind: UpgradeOption['kind'] }) {
  const cls = 'w-5 h-5';
  if (kind === 'attack') return <Flame className={`${cls} text-amber-400`} />;
  if (kind === 'maxHp') return <Heart className={`${cls} text-rose-400`} />;
  if (kind === 'speed') return <Wind className={`${cls} text-sky-400`} />;
  if (kind === 'defense') return <Shield className={`${cls} text-indigo-400`} />;
  if (kind === 'crit') return <Sparkles className={`${cls} text-purple-400`} />;
  return <Zap className={`${cls} text-emerald-400`} />;
}

export function LevelUpModal() {
  const phase = useGameStore((s) => s.phase);
  const level = useGameStore((s) => s.level);
  const pendingUpgrades = useGameStore((s) => s.pendingUpgrades);
  const selectUpgrade = useGameStore((s) => s.selectUpgrade);

  // Allow choosing 1 / 2 / 3 via keyboard
  useEffect(() => {
    if (phase !== 'levelup') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Digit1' && pendingUpgrades[0]) selectUpgrade(pendingUpgrades[0].id);
      if (e.code === 'Digit2' && pendingUpgrades[1]) selectUpgrade(pendingUpgrades[1].id);
      if (e.code === 'Digit3' && pendingUpgrades[2]) selectUpgrade(pendingUpgrades[2].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, pendingUpgrades, selectUpgrade]);

  if (phase !== 'levelup') return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-6">
      <div className="w-full max-w-3xl max-h-[92dvh] overflow-y-auto bg-[#0b0e17] border border-amber-500/60 p-4 sm:p-7">
        <div className="text-center">
          <div className="text-xs font-mono-num text-amber-400 tracking-wider">
            Level {level} Reached
          </div>
          <h2 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-slate-100">
            Choose an Upgrade
          </h2>
          <p className="mt-1.5 text-xs text-slate-400">
            Your vitality has been partially restored. Select one permanent blessing for this run.
          </p>
        </div>

        <div className="mt-4 sm:mt-7 grid grid-cols-3 gap-2.5 sm:gap-4">
          {pendingUpgrades.map((upg, idx) => (
            <button
              key={upg.id}
              onClick={() => selectUpgrade(upg.id)}
              className="group text-left p-3 sm:p-5 bg-[#121625] hover:bg-[#1a2238] border border-slate-700/80 hover:border-amber-400 transition-colors flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between mb-2 sm:mb-4">
                  <UpgradeIcon kind={upg.kind} />
                  <span className="text-[11px] font-mono-num text-slate-500 group-hover:text-amber-300">
                    [{idx + 1}]
                  </span>
                </div>
                <h3 className="font-display text-sm sm:text-lg font-bold text-slate-100">
                  {upg.title}
                </h3>
                <p className="mt-1.5 text-[11px] sm:text-xs text-slate-400 leading-relaxed">
                  {upg.subtitle}
                </p>
              </div>

              <div className="mt-3 sm:mt-5 pt-2 sm:pt-3 border-t border-slate-800 text-[11px] sm:text-xs font-mono-num font-semibold text-amber-300">
                {upg.statLabel}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
