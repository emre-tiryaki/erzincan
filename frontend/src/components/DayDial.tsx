import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { dayDate, shortDayDate } from '../demo-date.ts';

// Width of one day on the dial, in pixels.
export const TICK_PX = 14;
// Wheel travel that turns the dial by one day.
const WHEEL_STEP = 100;

interface Props {
  value: number;
  max: number;
  onChange: (day: number) => void;
  startDate: string;
  label: string;
  disabled?: boolean;
}

// Horizontal date dial: a ruler of days that turns forward. Hold and drag it to the left, or scroll the
// mouse wheel, to move to later days; it never goes before day 0 (the planner's own placement).
export function DayDial({ value, max, onChange, startDate, label, disabled = false }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; day: number } | null>(null);
  const wheel = useRef(0);
  const [dragging, setDragging] = useState(false);
  const clamp = (day: number) => Math.min(max, Math.max(0, Math.round(day)));

  // Latest props for the native wheel listener, which is added once.
  const latest = useRef({ value, disabled, onChange, clamp });
  latest.current = { value, disabled, onChange, clamp };

  // React wheel handlers are passive: the native listener can stop the side panel from scrolling instead.
  useEffect(() => {
    const el = ref.current!;
    const onWheel = (e: WheelEvent) => {
      const { value, disabled, onChange, clamp } = latest.current;
      if (disabled) return;
      e.preventDefault();
      wheel.current += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const steps = Math.trunc(wheel.current / WHEEL_STEP);
      if (!steps) return;
      wheel.current -= steps * WHEEL_STEP;
      const next = clamp(value + steps);
      if (next !== value) onChange(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, day: value };
    setDragging(true);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const next = clamp(drag.current.day + (drag.current.x - e.clientX) / TICK_PX);
    if (next !== value) onChange(next);
  };
  const up = () => {
    drag.current = null;
    setDragging(false);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 7, PageDown: -7 }[e.key];
    const next = step !== undefined ? clamp(value + step) : e.key === 'Home' ? 0 : e.key === 'End' ? max : undefined;
    if (next === undefined) return;
    e.preventDefault();
    if (next !== value) onChange(next);
  };

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={value === 0 ? 'Planlayıcı yerleştirir' : dayDate(startDate, value)}
      aria-disabled={disabled}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      className={`relative h-16 touch-none overflow-hidden rounded border border-outline-variant bg-surface select-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none ${
        disabled ? 'opacity-40' : dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
      style={{
        maskImage: 'linear-gradient(to right, transparent, black 20%, black 80%, transparent)',
      }}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-y-0 left-1/2 flex ${dragging ? '' : 'transition-transform duration-150 ease-out'}`}
        style={{ transform: `translateX(${-(value + 0.5) * TICK_PX}px)` }}
      >
        {Array.from({ length: max + 1 }, (_, day) => {
          const week = day % 7 === 0;
          return (
            <div key={day} className="relative flex shrink-0 flex-col items-center" style={{ width: TICK_PX }}>
              <span className={`mt-2 w-px ${week ? 'h-5 bg-on-surface' : 'h-3 bg-outline'}`} />
              {week && (
                <span className="absolute top-8 text-label-sm whitespace-nowrap text-on-surface-variant tabular-nums">
                  {shortDayDate(startDate, day)}
                </span>
              )}
            </div>
          );
        })}
      </div>
      <span aria-hidden="true" className="absolute inset-y-1 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-accent" />
    </div>
  );
}
