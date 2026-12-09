import { memo, useEffect, useRef, useState } from 'react';
import { ArrowUp, Hand, Wind } from 'lucide-react';
import { getUi, type Language } from '../game/i18n';
import { computeJoystickVector } from '../game/touchInput';

interface TouchJoystickProps {
  onMove: (x: number, z: number) => void;
}

export const TouchJoystick = memo(function TouchJoystick({ onMove }: TouchJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number; maxR: number }>({ x: 0, y: 0, maxR: 38 });
  const [active, setActive] = useState(false);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    return () => {
      onMoveRef.current(0, 0);
    };
  }, []);

  const releaseStick = () => {
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const updateFromClient = (clientX: number, clientY: number) => {
    const { x: ox, y: oy, maxR } = originRef.current;
    const vec = computeJoystickVector(clientX - ox, clientY - oy, maxR);
    setKnob({ x: vec.knobX, y: vec.knobY });
    onMove(vec.x, vec.z);
  };

  return (
    <div
      ref={baseRef}
      data-testid="touch-joystick"
      role="application"
      aria-label="Movement Joystick"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (pointerIdRef.current !== null) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const maxR = Math.max(28, rect.width * 0.36);
        pointerIdRef.current = e.pointerId;
        originRef.current = { x: cx, y: cy, maxR };
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic pointer events in tests may not support capture
        }
        setActive(true);
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateFromClient(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        releaseStick();
      }}
      onPointerCancel={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        releaseStick();
      }}
      onLostPointerCapture={() => {
        if (pointerIdRef.current !== null) releaseStick();
      }}
      className={`pointer-events-auto touch-none select-none relative w-[108px] h-[108px] sm:w-[122px] sm:h-[122px] rounded-full flex items-center justify-center transition-colors shrink-0 ${
        active
          ? 'bg-[#152429]/82 border-2 border-[#e8c77b]/80 shadow-[0_0_24px_rgba(232,199,123,0.28)]'
          : 'bg-[#121d21]/68 border border-[#e3c37d]/42 shadow-[0_8px_22px_rgba(8,12,16,0.45)]'
      }`}
    >
      {/* Subtle inner compass ring & cardinal notches */}
      <div
        className="w-[64%] h-[64%] rounded-full border border-[#e3c37d]/20 pointer-events-none"
        aria-hidden="true"
      />
      <span
        className="absolute top-2.5 left-1/2 -translate-x-1/2 w-1 h-1.5 rounded-full bg-[#e3c37d]/45 pointer-events-none"
        aria-hidden="true"
      />
      <span
        className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-1 h-1.5 rounded-full bg-[#e3c37d]/45 pointer-events-none"
        aria-hidden="true"
      />
      <span
        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1 rounded-full bg-[#e3c37d]/45 pointer-events-none"
        aria-hidden="true"
      />
      <span
        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-1.5 h-1 rounded-full bg-[#e3c37d]/45 pointer-events-none"
        aria-hidden="true"
      />

      {/* Analog Thumb Puck */}
      <div
        className={`absolute w-11 h-11 sm:w-12 sm:h-12 rounded-full pointer-events-none border-2 flex items-center justify-center shadow-[0_4px_12px_rgba(0,0,0,0.55)] ${
          active
            ? 'bg-gradient-to-b from-[#f3d68f] to-[#c79a4b] border-[#fff4d6]'
            : 'bg-gradient-to-b from-[#2b4047] to-[#1a292e] border-[#e3c37d]/70'
        }`}
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
        }}
      >
        <div
          className={`w-3.5 h-3.5 rounded-full ${
            active ? 'bg-[#fff7e2]/70' : 'bg-[#e3c37d]/35'
          }`}
        />
      </div>
    </div>
  );
});

interface TouchActionClusterProps {
  stamina: number;
  hasPrompt: boolean;
  promptVerb?: string;
  galeLeapActive: boolean;
  language: Language;
  onJumpStart: () => void;
  onJumpEnd: () => void;
  onInteract: () => void;
  onSprintChange: (active: boolean) => void;
}

export const TouchActionCluster = memo(function TouchActionCluster({
  stamina,
  hasPrompt,
  promptVerb,
  galeLeapActive,
  language,
  onJumpStart,
  onJumpEnd,
  onInteract,
  onSprintChange,
}: TouchActionClusterProps) {
  const ui = getUi(language);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [sprintLocked, setSprintLocked] = useState(false);
  const [sprintHeld, setSprintHeld] = useState(false);
  const sprintDownTimeRef = useRef(0);
  const sprintPointerRef = useRef<number | null>(null);

  const sprinting = sprintLocked || sprintHeld;
  const onSprintRef = useRef(onSprintChange);
  onSprintRef.current = onSprintChange;

  useEffect(() => {
    onSprintRef.current(sprinting);
  }, [sprinting]);

  useEffect(() => {
    return () => {
      onSprintRef.current(false);
    };
  }, []);

  const staminaFrac = Math.max(0, Math.min(1, stamina / 100));
  const ringR = 20;
  const ringCirc = 2 * Math.PI * ringR;
  const ringDashOffset = ringCirc * (1 - staminaFrac);

  const shortVerb = (() => {
    if (!promptVerb) return ui.touchAct;
    const word = promptVerb.split(' ')[0];
    return word.length > 7 ? ui.touchAct : word;
  })();

  return (
    <div
      className="pointer-events-none relative w-[134px] h-[116px] sm:w-[146px] sm:h-[126px] shrink-0 select-none"
      data-testid="touch-action-cluster"
    >
      {/* Contextual Interact / Act Button (Upper-Left of Jump Arc) */}
      <button
        type="button"
        tabIndex={-1}
        data-testid="touch-interact-btn"
        aria-label={hasPrompt ? `Interact: ${promptVerb ?? 'Action'}` : 'Interact'}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onInteract();
        }}
        className={`pointer-events-auto touch-none absolute top-0 left-3 w-[54px] h-[54px] sm:w-[58px] sm:h-[58px] rounded-full border-2 flex flex-col items-center justify-center transition-all active:scale-92 shadow-[0_8px_20px_rgba(8,12,16,0.5)] ${
          hasPrompt
            ? 'bg-gradient-to-b from-[#f0cf82] to-[#c99945] border-[#fff5d6] text-[#141f23] shadow-[0_0_22px_rgba(238,200,115,0.55)]'
            : 'bg-[#142024]/72 border-[#e3c37d]/35 text-[#bfb59c]/80'
        }`}
      >
        <Hand className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
        <span className="text-[9px] font-bold uppercase tracking-wide leading-none mt-0.5">
          {hasPrompt ? shortVerb : ui.touchAct}
        </span>
      </button>

      {/* Sprint Button with Live Stamina Ring (Hold or Tap-Toggle, Lower-Left of Jump Arc) */}
      <button
        type="button"
        tabIndex={-1}
        data-testid="touch-sprint-btn"
        aria-label={sprinting ? 'Disable Sprint' : 'Sprint'}
        aria-pressed={sprinting}
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          sprintPointerRef.current = e.pointerId;
          sprintDownTimeRef.current = performance.now();
          setSprintHeld(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore synthetic events
          }
        }}
        onPointerUp={(e) => {
          if (sprintPointerRef.current !== e.pointerId) return;
          e.stopPropagation();
          const heldMs = performance.now() - sprintDownTimeRef.current;
          sprintPointerRef.current = null;
          setSprintHeld(false);
          // Quick tap toggles Sprint Lock; long press behaves as hold-to-sprint
          if (heldMs < 240) {
            setSprintLocked((prev) => !prev);
          }
        }}
        onPointerCancel={(e) => {
          if (sprintPointerRef.current !== e.pointerId) return;
          e.stopPropagation();
          sprintPointerRef.current = null;
          setSprintHeld(false);
        }}
        className={`pointer-events-auto touch-none absolute bottom-1 left-0 w-[48px] h-[48px] sm:w-[52px] sm:h-[52px] rounded-full flex flex-col items-center justify-center transition-transform active:scale-92 shadow-[0_6px_18px_rgba(8,12,16,0.5)] ${
          sprinting
            ? 'bg-[#1d3c36]/92 text-[#a7f3d0]'
            : 'bg-[#142024]/78 text-[#d8ceb5]'
        }`}
      >
        <svg
          className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <circle
            cx="24"
            cy="24"
            r={ringR}
            fill="none"
            stroke="rgba(227, 195, 125, 0.25)"
            strokeWidth="3"
          />
          <circle
            cx="24"
            cy="24"
            r={ringR}
            fill="none"
            stroke={sprinting ? '#6ee7b7' : '#8adbb2'}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={ringCirc}
            strokeDashoffset={ringDashOffset}
          />
        </svg>
        <Wind className="w-4 h-4 relative z-10" aria-hidden="true" />
        <span className="text-[8px] font-bold uppercase tracking-wide leading-none mt-0.5 relative z-10">
          {sprintLocked ? ui.touchRun : ui.touchDash}
        </span>
      </button>

      {/* Primary Jump Button (Large Bottom-Right Anchor) */}
      <button
        type="button"
        tabIndex={-1}
        data-testid="touch-jump-btn"
        aria-label="Jump"
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setJumpPressed(true);
          onJumpStart();
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          setJumpPressed(false);
          onJumpEnd();
        }}
        onPointerCancel={(e) => {
          e.stopPropagation();
          setJumpPressed(false);
          onJumpEnd();
        }}
        onPointerLeave={() => {
          if (jumpPressed) {
            setJumpPressed(false);
            onJumpEnd();
          }
        }}
        className={`pointer-events-auto touch-none absolute bottom-0 right-0 w-[64px] h-[64px] sm:w-[70px] sm:h-[70px] rounded-full border-2 flex flex-col items-center justify-center transition-transform shadow-[0_10px_24px_rgba(8,12,16,0.55)] ${
          jumpPressed
            ? 'scale-92 bg-[#2a454d] border-[#f4d78b] text-[#fff8e6]'
            : galeLeapActive
              ? 'bg-[#173634]/90 border-[#6ee7b7]/85 text-[#bbf7d0] shadow-[0_0_20px_rgba(110,231,183,0.35)]'
              : 'bg-[#17262b]/86 border-[#e3c37d]/65 text-[#fbf4e1]'
        }`}
      >
        <ArrowUp className="w-6 h-6" aria-hidden="true" />
        <span className="text-[10px] font-bold uppercase tracking-wider leading-none mt-0.5">
          {galeLeapActive ? ui.touchLeap : ui.touchJump}
        </span>
      </button>
    </div>
  );
});
