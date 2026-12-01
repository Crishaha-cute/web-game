import { Volume2, VolumeX } from 'lucide-react';
import { useGameStore } from '../../game/store';
import { SocialLinks } from './SocialLinks';

export function TitleScreen() {
  const phase = useGameStore((s) => s.phase);
  const persistent = useGameStore((s) => s.persistent);
  const muted = useGameStore((s) => s.muted);
  const lowQuality = useGameStore((s) => s.lowQuality);
  const startNewRun = useGameStore((s) => s.startNewRun);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const toggleLowQuality = useGameStore((s) => s.toggleLowQuality);

  if (phase !== 'title') return null;

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-8 md:p-14 bg-gradient-to-r from-[#07090f]/92 via-[#07090f]/58 to-transparent">
      {/* Top Row: Minimal Graphics & Mute Controls */}
      <div className="flex items-center justify-between">
        <div className="text-xs tracking-widest text-slate-400 font-medium">
          3D First-Person Roguelike
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleLowQuality}
            className="h-9 px-3 bg-[#0e121e]/90 hover:bg-[#192033] border border-slate-700/70 text-slate-300 text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            {lowQuality ? 'Graphics: Performance' : 'Graphics: Standard'}
          </button>
          <button
            onClick={toggleMute}
            className="h-9 px-3 bg-[#0e121e]/90 hover:bg-[#192033] border border-slate-700/70 text-slate-300 text-xs font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {muted ? (
              <>
                <VolumeX className="w-4 h-4 text-rose-400" />
                <span>Sound Off</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-sky-400" />
                <span>Sound On</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Left-Aligned Lockup Over Calm Negative Space */}
      <div className="max-w-xl">
        {/* Bespoke Inline SVG Dungeon Zero Crest + Lockup */}
        <div className="flex items-center gap-4 mb-5">
          <svg
            width="52"
            height="52"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="shrink-0"
          >
            <polygon
              points="32,3 58,18 58,46 32,61 6,46 6,18"
              stroke="#38bdf8"
              strokeWidth="2"
              fill="#0c111e"
            />
            <polygon
              points="32,11 50,21.5 50,42.5 32,53 14,42.5 14,21.5"
              stroke="#a855f7"
              strokeOpacity="0.65"
              strokeWidth="1.2"
              fill="none"
            />
            <path
              d="M32 15 L36 32 L32 49 L28 32 Z"
              fill="#e2e8f0"
            />
            <path
              d="M22 32 L42 32"
              stroke="#fbbf24"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="32" cy="32" r="3.5" fill="#38bdf8" />
          </svg>
          <div>
            <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-wider text-slate-50 leading-none">
              DUNGEON ZERO
            </h1>
            <div className="mt-2 h-px w-48 bg-gradient-to-r from-sky-400 via-purple-400/60 to-transparent" />
          </div>
        </div>

        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md">
          Descend into procedurally forged stone vaults. Master blade and shield in real-time
          combat, uncover enchanted relics, and vanquish the wardens guarding deeper floors.
        </p>

        {/* Primary CTA */}
        <div className="mt-8 flex items-center gap-5">
          <button
            onClick={startNewRun}
            className="px-8 py-3.5 bg-sky-500 hover:bg-sky-400 active:bg-sky-600 text-slate-950 font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap"
          >
            Enter Dungeon
          </button>
          <span className="text-xs text-slate-400 font-mono-num">Press Enter or Space</span>
        </div>

        {/* Persistent Career Records (Unboxed Clean Typography) */}
        {persistent.runsPlayed > 0 && (
          <div className="mt-8 pt-5 border-t border-slate-800/80 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 font-mono-num">
            <span>
              Best Floor <strong className="text-slate-100">{persistent.bestFloor}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Highest Level <strong className="text-slate-100">{persistent.highestLevel}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Slain <strong className="text-slate-100">{persistent.totalKills}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Bosses <strong className="text-purple-300">{persistent.totalBossesSlain}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Gold <strong className="text-amber-400">{persistent.totalGold}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Single Flat Control-Hint & Credit Footer Line */}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-slate-400">
        <div className="font-mono-num tracking-tight">
          WASD Move · Mouse Look · LMB Attack · RMB Block · E Interact · Shift Sprint · Space Dodge · Q Potion · I Inventory · V Camera · Esc Pause
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 whitespace-nowrap shrink-0">
          <div className="text-slate-300 font-medium">
            Developed by <span className="text-sky-300 font-semibold">Cris Manzano</span>
          </div>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <SocialLinks />
        </div>
      </div>
    </div>
  );
}
