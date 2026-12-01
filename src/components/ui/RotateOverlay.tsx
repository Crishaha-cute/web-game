import { RotateCw } from 'lucide-react';
import { requestLandscapeOrientation, useMobileDevice } from '../../game/useMobileDevice';

export function RotateOverlay() {
  const { showRotateOverlay } = useMobileDevice();

  if (!showRotateOverlay) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07090f]/96 px-8 text-center select-none touch-game-surface"
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device to landscape"
    >
      {/* Animated Smartphone Rotation Graphic */}
      <div className="mb-7 flex items-center justify-center">
        <svg
          width="88"
          height="88"
          viewBox="0 0 88 88"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="animate-rotate-hint"
          aria-hidden="true"
        >
          <rect
            x="24"
            y="10"
            width="40"
            height="68"
            rx="7"
            stroke="#38bdf8"
            strokeWidth="2.5"
            fill="#0d1322"
          />
          <line x1="37" y1="17" x2="51" y2="17" stroke="#64748b" strokeWidth="2" strokeLinecap="round" />
          <circle cx="44" cy="69" r="2.8" fill="#38bdf8" />
          <path
            d="M36 39 L44 31 L52 39 M44 31 L44 52"
            stroke="#e2e8f0"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <div className="text-xs font-mono-num tracking-widest text-sky-400 uppercase mb-2">
        Landscape Required
      </div>
      <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">
        Rotate Your Device
      </h2>
      <p className="mt-2.5 max-w-xs text-sm text-slate-400 leading-relaxed">
        DUNGEON ZERO is designed for horizontal gameplay. Turn your screen sideways for full touch
        controls.
      </p>

      <button
        type="button"
        onClick={() => {
          void requestLandscapeOrientation();
        }}
        className="mt-7 inline-flex items-center gap-2 px-5 py-3 bg-sky-500 hover:bg-sky-400 active:bg-sky-600 text-slate-950 font-bold text-xs tracking-wide cursor-pointer"
      >
        <RotateCw className="w-4 h-4" />
        <span>Lock Landscape</span>
      </button>
    </div>
  );
}
