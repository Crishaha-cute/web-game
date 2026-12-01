import { useGameStore } from '../../game/store';
import { useMobileDevice } from '../../game/useMobileDevice';
import { SocialLinks } from './SocialLinks';

export function PauseAndGameOver() {
  const phase = useGameStore((s) => s.phase);
  const floor = useGameStore((s) => s.floor);
  const level = useGameStore((s) => s.level);
  const kills = useGameStore((s) => s.kills);
  const bossesSlain = useGameStore((s) => s.bossesSlain);
  const gold = useGameStore((s) => s.gold);
  const thirdPerson = useGameStore((s) => s.thirdPerson);
  const muted = useGameStore((s) => s.muted);
  const lowQuality = useGameStore((s) => s.lowQuality);
  const touchControlsMode = useGameStore((s) => s.touchControlsMode);
  const persistent = useGameStore((s) => s.persistent);

  const setPhase = useGameStore((s) => s.setPhase);
  const startNewRun = useGameStore((s) => s.startNewRun);
  const toggleThirdPerson = useGameStore((s) => s.toggleThirdPerson);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const toggleLowQuality = useGameStore((s) => s.toggleLowQuality);
  const cycleTouchControlsMode = useGameStore((s) => s.cycleTouchControlsMode);

  const { isTouchDevice } = useMobileDevice();

  const touchLabel = touchControlsMode === 'off' ? 'Off' : 'On';

  if (phase === 'paused') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-3 sm:p-6">
        <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#0b0e17] border border-slate-700/80 p-5 sm:p-7">
          <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">
            Paused
          </h2>
          <div className="mt-1 text-xs font-mono-num text-slate-400">
            Floor {floor} · Level {level} · {gold} Gold
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <button
              onClick={() => setPhase('playing')}
              className="w-full py-2.5 px-4 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Resume Descent
            </button>
            <button
              onClick={() => setPhase('inventory')}
              className="w-full py-2.5 px-4 bg-[#141928] hover:bg-[#1c2338] border border-slate-700 text-slate-100 font-medium text-sm cursor-pointer"
            >
              Open Inventory
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={toggleThirdPerson}
                className="py-2.5 px-3 bg-[#141928] hover:bg-[#1c2338] border border-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
              >
                Camera: {thirdPerson ? '3rd-Person' : '1st-Person'}
              </button>
              <button
                onClick={toggleMute}
                className="py-2.5 px-3 bg-[#141928] hover:bg-[#1c2338] border border-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
              >
                Audio: {muted ? 'Muted' : 'Enabled'}
              </button>
            </div>
            {isTouchDevice ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={toggleLowQuality}
                  className="py-2.5 px-3 bg-[#141928] hover:bg-[#1c2338] border border-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
                >
                  Graphics: {lowQuality ? 'Performance' : 'Standard'}
                </button>
                <button
                  onClick={cycleTouchControlsMode}
                  className="py-2.5 px-3 bg-[#141928] hover:bg-[#1c2338] border border-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
                >
                  Touch UI: {touchLabel}
                </button>
              </div>
            ) : (
              <button
                onClick={toggleLowQuality}
                className="w-full py-2.5 px-4 bg-[#141928] hover:bg-[#1c2338] border border-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
              >
                Graphics: {lowQuality ? 'Performance (Fastest)' : 'Standard'}
              </button>
            )}
            <button
              onClick={startNewRun}
              className="w-full py-2.5 px-4 bg-[#141928] hover:bg-[#1c2338] border border-slate-700 text-slate-200 font-medium text-sm cursor-pointer"
            >
              Start New Run
            </button>
            <button
              onClick={() => setPhase('title')}
              className="w-full py-2 px-4 bg-transparent hover:bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 text-xs font-medium cursor-pointer"
            >
              Return to Title
            </button>
          </div>

          <div className="mt-5 pt-3.5 border-t border-slate-800 grid grid-cols-2 gap-y-1.5 text-[11px] font-mono-num text-slate-400">
            {isTouchDevice ? (
              <>
                <span>Left Stick — Move</span>
                <span>Right Drag — Look</span>
                <span>Sword — Attack</span>
                <span>Shield — Block / Parry</span>
                <span>Wind — Dodge</span>
                <span>Arrow — Jump</span>
                <span>Hand — Interact</span>
                <span>Flask — Potion</span>
                <span>Bag — Inventory</span>
                <span>Outer Stick — Sprint</span>
              </>
            ) : (
              <>
                <span>WASD — Move</span>
                <span>Mouse — Look</span>
                <span>LMB — Attack / Cast</span>
                <span>RMB — Block / Parry</span>
                <span>Space — Dodge / Jump</span>
                <span>Shift — Sprint</span>
                <span>E — Interact</span>
                <span>Q — Use Potion</span>
                <span>I — Inventory</span>
                <span>V — 1P / 3P Camera</span>
              </>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-col items-center gap-2 text-xs text-slate-400">
            <div>
              Developed by <span className="text-slate-200 font-semibold">Cris Manzano</span>
            </div>
            <SocialLinks />
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'gameover') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/84 p-3 sm:p-6">
        <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#0b0e17] border border-rose-800/70 p-5 sm:p-8 text-center">
          <div className="text-xs font-mono-num text-rose-400 tracking-wider">You Have Fallen</div>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-100">
            Claimed by the Abyss
          </h2>
          <p className="mt-2 text-xs text-slate-400">
            Every descent reshapes the halls of Dungeon Zero. Rise again with sharper instincts.
          </p>

          <div className="mt-5 py-3.5 border-y border-slate-800 grid grid-cols-2 gap-y-2.5 text-xs font-mono-num">
            <div className="flex flex-col">
              <span className="text-slate-500">Floor Reached</span>
              <span className="text-lg font-bold text-slate-100">{floor}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-500">Character Level</span>
              <span className="text-lg font-bold text-slate-100">{level}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-500">Monsters Slain</span>
              <span className="text-lg font-bold text-slate-100">{kills}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-slate-500">Bosses Defeated</span>
              <span className="text-lg font-bold text-purple-300">{bossesSlain}</span>
            </div>
          </div>

          <div className="mt-3 text-xs font-mono-num text-slate-400">
            Run Gold: <span className="text-amber-400">{gold}</span> · Best Floor:{' '}
            <span className="text-sky-400">{persistent.bestFloor}</span>
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <button
              onClick={startNewRun}
              className="w-full py-3 px-5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm tracking-wide cursor-pointer"
            >
              Descend Again
            </button>
            <button
              onClick={() => setPhase('title')}
              className="w-full py-2.5 px-4 bg-[#141928] hover:bg-[#1c2338] border border-slate-700 text-slate-300 text-xs font-medium cursor-pointer"
            >
              Return to Title
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
