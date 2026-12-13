import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { Direction } from '../types/game';

interface RetroDPadProps {
  onDirection: (dir: Direction) => void;
  disabled?: boolean;
  accentColor: string;
}

export const RetroDPad: React.FC<RetroDPadProps> = ({
  onDirection,
  disabled = false,
  accentColor,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const lastTriggeredDir = useRef<Direction | null>(null);
  const [pressedDir, setPressedDir] = useState<Direction | null>(null);

  const resolveDirectionFromPoint = (clientX: number, clientY: number): Direction | null => {
    const el = padRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;

    // Small center deadzone so resting thumb in the center pivot doesn't misfire
    if (Math.hypot(dx, dy) < 12) return null;

    if (Math.abs(dx) > Math.abs(dy)) {
      return dx > 0 ? 'RIGHT' : 'LEFT';
    }
    return dy > 0 ? 'DOWN' : 'UP';
  };

  const triggerDirection = (dir: Direction | null, forceFire: boolean) => {
    setPressedDir(dir);
    if (!dir || disabled) return;
    if (forceFire || lastTriggeredDir.current !== dir) {
      lastTriggeredDir.current = dir;
      onDirection(dir);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerId.current = e.pointerId;
    const dir = resolveDirectionFromPoint(e.clientX, e.clientY);
    triggerDirection(dir, true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    const dir = resolveDirectionFromPoint(e.clientX, e.clientY);
    if (dir !== lastTriggeredDir.current) {
      triggerDirection(dir, false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current === e.pointerId) {
      activePointerId.current = null;
      lastTriggeredDir.current = null;
      setPressedDir(null);
    }
  };

  const armClass = (dir: Direction) => {
    const active = pressedDir === dir;
    return `flex items-center justify-center transition-transform duration-75 select-none ${
      active
        ? 'bg-[#3A404B] translate-y-[1px] shadow-inner'
        : 'bg-[#282D36] hover:bg-[#313742] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
    }`;
  };

  return (
    <div className="flex flex-col items-center select-none">
      {/* Recessed circular hardware well */}
      <div
        ref={padRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="group"
        aria-label="Directional control pad"
        style={{ touchAction: 'none' }}
        className="relative w-[168px] h-[168px] rounded-full bg-[#171A20] border border-white/10 shadow-[inset_0_4px_12px_rgba(0,0,0,0.7)] p-2 grid grid-cols-3 grid-rows-3"
      >
        {/* Top-left empty */}
        <div />

        {/* UP arm (50x50+ touch area) */}
        <button
          type="button"
          aria-label="Move Up"
          onClick={(e) => e.preventDefault()}
          className={`${armClass('UP')} rounded-t-xl border-x border-t border-white/10 min-h-[48px] min-w-[48px]`}
        >
          <ChevronUp
            className="w-6 h-6"
            style={{ color: pressedDir === 'UP' ? accentColor : '#CBD5E1' }}
          />
        </button>

        {/* Top-right empty */}
        <div />

        {/* LEFT arm */}
        <button
          type="button"
          aria-label="Move Left"
          onClick={(e) => e.preventDefault()}
          className={`${armClass('LEFT')} rounded-l-xl border-y border-l border-white/10 min-h-[48px] min-w-[48px]`}
        >
          <ChevronLeft
            className="w-6 h-6"
            style={{ color: pressedDir === 'LEFT' ? accentColor : '#CBD5E1' }}
          />
        </button>

        {/* Center Pivot */}
        <div className="bg-[#242932] flex items-center justify-center">
          <div className="w-5 h-5 rounded-full bg-[#1A1D24] border border-white/5 shadow-inner" />
        </div>

        {/* RIGHT arm */}
        <button
          type="button"
          aria-label="Move Right"
          onClick={(e) => e.preventDefault()}
          className={`${armClass('RIGHT')} rounded-r-xl border-y border-r border-white/10 min-h-[48px] min-w-[48px]`}
        >
          <ChevronRight
            className="w-6 h-6"
            style={{ color: pressedDir === 'RIGHT' ? accentColor : '#CBD5E1' }}
          />
        </button>

        {/* Bottom-left empty */}
        <div />

        {/* DOWN arm */}
        <button
          type="button"
          aria-label="Move Down"
          onClick={(e) => e.preventDefault()}
          className={`${armClass('DOWN')} rounded-b-xl border-x border-b border-white/10 min-h-[48px] min-w-[48px]`}
        >
          <ChevronDown
            className="w-6 h-6"
            style={{ color: pressedDir === 'DOWN' ? accentColor : '#CBD5E1' }}
          />
        </button>

        {/* Bottom-right empty */}
        <div />
      </div>
    </div>
  );
};
