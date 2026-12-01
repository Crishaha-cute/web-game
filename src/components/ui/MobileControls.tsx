import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowUp,
  Backpack,
  FlaskConical,
  Hand,
  Pause,
  Shield,
  Sparkles,
  Swords,
  Wind,
} from 'lucide-react';
import { useGameStore } from '../../game/store';
import { resetTouchInputs, runtime } from '../../game/runtimeState';
import { useMobileDevice } from '../../game/useMobileDevice';
import { audio } from '../../game/audio';

const JOY_DEADZONE = 0.12;
const LOOK_SENSITIVITY_X = 0.0048;
const LOOK_SENSITIVITY_Y = 0.0042;
const MAX_PITCH = Math.PI * 0.44;

export function MobileControls() {
  const phase = useGameStore((s) => s.phase);
  const interactPrompt = useGameStore((s) => s.interactPrompt);
  const stamina = useGameStore((s) => s.stamina);
  const equippedWeapon = useGameStore((s) => s.equippedWeapon);
  const inventory = useGameStore((s) => s.inventory);

  const toggleInventory = useGameStore((s) => s.toggleInventory);
  const setPhase = useGameStore((s) => s.setPhase);
  const useConsumable = useGameStore((s) => s.useConsumable);

  const { showTouchControls, showRotateOverlay } = useMobileDevice();

  // Multi-touch pointer tracking refs (zero React re-renders during drag)
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const joyKnobRef = useRef<HTMLDivElement>(null);
  const joyDirRef = useRef<HTMLDivElement>(null);
  const joyRingRef = useRef<HTMLDivElement>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const joyCenterRef = useRef({ x: 0, y: 0, maxR: 42 });

  const lookPointerIdRef = useRef<number | null>(null);
  const lookLastRef = useRef({ x: 0, y: 0 });

  const attackPointerIdRef = useRef<number | null>(null);
  const blockPointerIdRef = useRef<number | null>(null);

  // Lightweight pressed states for tactile visual feedback on buttons
  const [attackPressed, setAttackPressed] = useState(false);
  const [blockPressed, setBlockPressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [dodgePressed, setDodgePressed] = useState(false);
  const [interactPressed, setInteractPressed] = useState(false);

  // Clean up all touch inputs whenever controls unmount or hide
  useEffect(() => {
    if (phase !== 'playing' || !showTouchControls || showRotateOverlay) {
      joyPointerIdRef.current = null;
      lookPointerIdRef.current = null;
      attackPointerIdRef.current = null;
      blockPointerIdRef.current = null;
      resetTouchInputs();
      setAttackPressed(false);
      setBlockPressed(false);
    }
    return () => {
      resetTouchInputs();
    };
  }, [phase, showTouchControls, showRotateOverlay]);

  if (phase !== 'playing' || !showTouchControls || showRotateOverlay) {
    return null;
  }

  const potionCount = inventory.filter((i) => i.category === 'consumable').length;
  const canInteract = interactPrompt !== null;
  const canDodge = stamina >= 24;
  const isStaff = equippedWeapon.weaponStyle === 'staff';

  // --- LEFT VIRTUAL JOYSTICK HANDLERS ---
  const resetJoystickVisuals = () => {
    runtime.joyX = 0;
    runtime.joyY = 0;
    runtime.joySprint = false;
    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
    if (joyDirRef.current) {
      joyDirRef.current.style.opacity = '0';
    }
    if (joyRingRef.current) {
      joyRingRef.current.style.borderColor = 'rgba(226, 232, 240, 0.22)';
    }
  };

  const updateJoystickFromPoint = (clientX: number, clientY: number) => {
    const { x: cx, y: cy, maxR } = joyCenterRef.current;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(dist, maxR);
    const angle = Math.atan2(rawDy, rawDx);

    const knobX = Math.cos(angle) * clampedDist;
    const knobY = Math.sin(angle) * clampedDist;

    if (joyKnobRef.current) {
      joyKnobRef.current.style.transform = `translate3d(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px, 0px)`;
    }

    const normMag = clampedDist / maxR;
    if (normMag < JOY_DEADZONE) {
      runtime.joyX = 0;
      runtime.joyY = 0;
      runtime.joySprint = false;
      if (joyDirRef.current) {
        joyDirRef.current.style.opacity = '0';
      }
      if (joyRingRef.current) {
        joyRingRef.current.style.borderColor = 'rgba(226, 232, 240, 0.22)';
      }
      return;
    }

    // Remap beyond deadzone to smooth 0..1 magnitude
    const scaledMag = (normMag - JOY_DEADZONE) / (1 - JOY_DEADZONE);
    runtime.joyX = Math.cos(angle) * scaledMag;
    runtime.joyY = -Math.sin(angle) * scaledMag; // Screen up (-Y) => forward (+1)
    runtime.joySprint = normMag > 0.9;

    if (joyDirRef.current) {
      const deg = (angle * 180) / Math.PI + 90;
      joyDirRef.current.style.opacity = String(Math.min(0.95, 0.35 + scaledMag * 0.6));
      joyDirRef.current.style.transform = `rotate(${deg.toFixed(1)}deg)`;
    }
    if (joyRingRef.current) {
      joyRingRef.current.style.borderColor = runtime.joySprint
        ? 'rgba(56, 189, 248, 0.72)'
        : 'rgba(226, 232, 240, 0.36)';
    }
  };

  const onJoyDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerIdRef.current !== null) return;
    audio.unlock();

    const base = joyBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    joyCenterRef.current = {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5,
      maxR: rect.width * 0.36,
    };

    joyPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const onJoyMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerIdRef.current !== e.pointerId) return;
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const onJoyUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerIdRef.current !== e.pointerId) return;
    joyPointerIdRef.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    resetJoystickVisuals();
  };

  // --- RIGHT CAMERA TOUCH-LOOK AREA HANDLERS ---
  const onLookDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== null) return;
    audio.unlock();
    lookPointerIdRef.current = e.pointerId;
    lookLastRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onLookMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    const dx = e.clientX - lookLastRef.current.x;
    const dy = e.clientY - lookLastRef.current.y;
    lookLastRef.current = { x: e.clientX, y: e.clientY };

    runtime.yaw -= dx * LOOK_SENSITIVITY_X;
    const nextPitch = runtime.pitch - dy * LOOK_SENSITIVITY_Y;
    runtime.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, nextPitch));
  };

  const onLookUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    lookPointerIdRef.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // --- RIGHT COMBAT ACTION BUTTON HANDLERS ---
  const onAttackDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    audio.unlock();
    attackPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    runtime.attackRequested = true;
    runtime.touchAttackHeld = true;
    setAttackPressed(true);
  };

  const onAttackUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (attackPointerIdRef.current !== e.pointerId) return;
    attackPointerIdRef.current = null;
    runtime.touchAttackHeld = false;
    setAttackPressed(false);
  };

  const onBlockDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    audio.unlock();
    blockPointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    runtime.isBlocking = true;
    runtime.blockStartTime = performance.now();
    setBlockPressed(true);
  };

  const onBlockUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (blockPointerIdRef.current !== e.pointerId) return;
    blockPointerIdRef.current = null;
    runtime.isBlocking = false;
    setBlockPressed(false);
  };

  const onJumpDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    audio.unlock();
    runtime.jumpRequested = true;
    setJumpPressed(true);
    window.setTimeout(() => setJumpPressed(false), 140);
  };

  const onDodgeDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    audio.unlock();
    runtime.dodgeRequested = true;
    setDodgePressed(true);
    window.setTimeout(() => setDodgePressed(false), 160);
  };

  const onInteractDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!canInteract) return;
    audio.unlock();
    runtime.interactRequested = true;
    setInteractPressed(true);
    window.setTimeout(() => setInteractPressed(false), 150);
  };

  return (
    <div className="fixed inset-0 z-25 pointer-events-none select-none overflow-hidden touch-game-surface">
      {/* RIGHT-SIDE CAMERA TOUCH-LOOK AREA (behind action buttons) */}
      <div
        onPointerDown={onLookDown}
        onPointerMove={onLookMove}
        onPointerUp={onLookUp}
        onPointerCancel={onLookUp}
        onLostPointerCapture={onLookUp}
        aria-label="Camera Look Area"
        className="absolute top-0 right-0 bottom-0 w-[56%] z-0 pointer-events-auto touch-game-surface"
      />

      {/* LEFT-SIDE VIRTUAL JOYSTICK (Fixed Bottom-Left, Safe Area Inset) */}
      <div
        className="absolute z-10 pointer-events-auto touch-game-surface"
        style={{
          bottom: 'max(14px, env(safe-area-inset-bottom))',
          left: 'max(18px, env(safe-area-inset-left))',
        }}
      >
        <div
          ref={joyBaseRef}
          onPointerDown={onJoyDown}
          onPointerMove={onJoyMove}
          onPointerUp={onJoyUp}
          onPointerCancel={onJoyUp}
          onLostPointerCapture={onJoyUp}
          aria-label="Movement Joystick"
          className="relative flex items-center justify-center rounded-full touch-game-surface"
          style={{
            width: 'clamp(112px, 28vh, 138px)',
            height: 'clamp(112px, 28vh, 138px)',
          }}
        >
          {/* Semi-transparent circular base */}
          <div
            ref={joyRingRef}
            className="absolute inset-0 rounded-full bg-[#090d17]/55 border transition-colors duration-100"
            style={{ borderColor: 'rgba(226, 232, 240, 0.22)' }}
          />

          {/* Subtle inner guide ring + cardinal markers */}
          <div className="absolute inset-[18%] rounded-full border border-white/10 pointer-events-none" />
          <span className="absolute top-2 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-slate-300/35 pointer-events-none" />
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-slate-300/35 pointer-events-none" />
          <span className="absolute left-2 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-slate-300/35 pointer-events-none" />
          <span className="absolute right-2 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full bg-slate-300/35 pointer-events-none" />

          {/* Active direction arc indicator (rotates via DOM ref) */}
          <div
            ref={joyDirRef}
            className="absolute inset-0 pointer-events-none transition-opacity duration-75"
            style={{ opacity: 0 }}
          >
            <div className="absolute top-0.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[8px] border-b-sky-400" />
          </div>

          {/* Movable circular joystick knob */}
          <div
            ref={joyKnobRef}
            className="w-[42%] h-[42%] rounded-full bg-slate-100/24 border border-sky-300/55 shadow-[0_0_16px_rgba(56,189,248,0.2)] pointer-events-none flex items-center justify-center"
            style={{ willChange: 'transform' }}
          >
            <div className="w-2.5 h-2.5 rounded-full bg-sky-300/75" />
          </div>
        </div>
      </div>

      {/* TOP-RIGHT SEPARATE UTILITY BUTTONS (Potion, Inventory, Pause) */}
      <div
        className="absolute z-20 flex items-center gap-2 pointer-events-auto"
        style={{
          top: 'max(10px, env(safe-area-inset-top))',
          right: 'max(14px, env(safe-area-inset-right))',
        }}
      >
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            audio.unlock();
            useConsumable();
          }}
          aria-label="Use Health Potion"
          className={`relative w-11 h-11 rounded-full border flex items-center justify-center transition-transform active:scale-92 touch-game-surface ${
            potionCount > 0
              ? 'bg-[#090d17]/65 border-rose-400/45 text-rose-300'
              : 'bg-[#090d17]/40 border-white/15 text-slate-500'
          }`}
        >
          <FlaskConical className="w-4 h-4" />
          <span className="absolute -bottom-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#090d17] border border-slate-600 text-[10px] font-mono-num font-bold text-slate-100 flex items-center justify-center">
            {potionCount}
          </span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            toggleInventory();
          }}
          aria-label="Open Inventory"
          className="w-11 h-11 rounded-full bg-[#090d17]/65 border border-white/22 active:bg-sky-500/30 active:border-sky-300/70 text-sky-300 flex items-center justify-center transition-transform active:scale-92 touch-game-surface"
        >
          <Backpack className="w-4 h-4" />
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            setPhase('paused');
          }}
          aria-label="Pause Game"
          className="w-11 h-11 rounded-full bg-[#090d17]/65 border border-white/22 active:bg-slate-200/20 text-slate-200 flex items-center justify-center transition-transform active:scale-92 touch-game-surface"
        >
          <Pause className="w-4 h-4" />
        </button>
      </div>

      {/* BOTTOM-RIGHT TRANSPARENT ACTION BUTTON CLUSTER */}
      <div
        className="absolute z-20 pointer-events-none"
        style={{
          bottom: 'max(14px, env(safe-area-inset-bottom))',
          right: 'max(18px, env(safe-area-inset-right))',
          width: '188px',
          height: '164px',
        }}
      >
        {/* INTERACT (Only active when an interactable object is in range) */}
        <button
          type="button"
          disabled={!canInteract}
          onPointerDown={onInteractDown}
          aria-label="Interact"
          className={`absolute top-2 left-10 w-[50px] h-[50px] rounded-full border flex flex-col items-center justify-center transition-all duration-100 touch-game-surface ${
            canInteract
              ? interactPressed
                ? 'pointer-events-auto bg-amber-400/45 border-amber-300 text-amber-100 scale-92'
                : 'pointer-events-auto bg-amber-500/24 border-amber-400/80 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.28)]'
              : 'pointer-events-none bg-[#090d17]/30 border-white/10 text-slate-500 opacity-30'
          }`}
        >
          <Hand className="w-5 h-5" />
        </button>

        {/* JUMP (Above Attack) */}
        <button
          type="button"
          onPointerDown={onJumpDown}
          aria-label="Jump"
          className={`absolute top-1 right-2 w-[48px] h-[48px] rounded-full border flex items-center justify-center pointer-events-auto transition-all duration-75 touch-game-surface ${
            jumpPressed
              ? 'bg-sky-400/40 border-sky-300 text-white scale-92'
              : 'bg-[#090d17]/58 border-white/24 text-slate-100'
          }`}
        >
          <ArrowUp className="w-5 h-5" />
        </button>

        {/* DODGE / DASH (Left-upper arc) */}
        <button
          type="button"
          onPointerDown={onDodgeDown}
          aria-label="Dodge Dash"
          className={`absolute bottom-[62px] left-0 w-[48px] h-[48px] rounded-full border flex items-center justify-center pointer-events-auto transition-all duration-75 touch-game-surface ${
            dodgePressed
              ? 'bg-sky-400/45 border-sky-300 text-white scale-92'
              : canDodge
                ? 'bg-[#090d17]/58 border-white/24 text-sky-200'
                : 'bg-[#090d17]/38 border-white/12 text-slate-500 opacity-50'
          }`}
        >
          <Wind className="w-5 h-5" />
        </button>

        {/* BLOCK / PARRY (Left of Attack — Hold to Block) */}
        <button
          type="button"
          onPointerDown={onBlockDown}
          onPointerUp={onBlockUp}
          onPointerCancel={onBlockUp}
          onLostPointerCapture={onBlockUp}
          aria-label="Block or Parry"
          className={`absolute bottom-1 left-[46px] w-[52px] h-[52px] rounded-full border flex items-center justify-center pointer-events-auto transition-all duration-75 touch-game-surface ${
            blockPressed
              ? 'bg-sky-500/45 border-sky-300 text-white scale-95 shadow-[0_0_16px_rgba(56,189,248,0.4)]'
              : 'bg-[#090d17]/60 border-white/25 text-slate-100'
          }`}
        >
          <Shield className="w-5 h-5" />
        </button>

        {/* PRIMARY ATTACK (Large Bottom-Right Circular Button — Tap or Hold) */}
        <button
          type="button"
          onPointerDown={onAttackDown}
          onPointerUp={onAttackUp}
          onPointerCancel={onAttackUp}
          onLostPointerCapture={onAttackUp}
          aria-label="Attack"
          className={`absolute bottom-0 right-0 w-[74px] h-[74px] rounded-full border-2 flex items-center justify-center pointer-events-auto transition-all duration-75 touch-game-surface ${
            attackPressed
              ? 'bg-rose-500/45 border-amber-300 text-white scale-92 shadow-[0_0_22px_rgba(244,63,94,0.5)]'
              : 'bg-[#090d17]/65 border-white/35 text-slate-50 shadow-[0_0_14px_rgba(0,0,0,0.45)]'
          }`}
        >
          {isStaff ? <Sparkles className="w-7 h-7 text-sky-300" /> : <Swords className="w-7 h-7" />}
        </button>
      </div>
    </div>
  );
}
