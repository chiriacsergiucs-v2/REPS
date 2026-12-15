// ProgressRing (Task 695, UI-D30): a decorative ring that shows how much of a goal is reached. It carries no meaning of
// its own (WCAG 1.4.1): the figures stay as text next to it, so the ring is hidden from assistive technology. A fraction
// above 1 fills the ring and is not clamped in the text, only in the drawing; a fraction below 0 or not a number draws
// an empty ring.
import type { CSSProperties, ReactElement } from 'react';

export type RingTone = 'move' | 'exercise' | 'stand';

export interface ProgressRingProps {
  /** Reached share of the goal, 1 = the goal. */
  fraction: number;
  tone?: RingTone;
  /** Edge length in px. */
  size?: number;
}

const STROKE = 10;
const RADIUS = 45;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ProgressRing({ fraction, tone = 'move', size = 72 }: ProgressRingProps): ReactElement {
  const drawn = Number.isFinite(fraction) ? Math.min(Math.max(fraction, 0), 1) : 0;
  const className = ['ring', 'ring--' + tone].join(' ');
  const style = { '--ring-offset': String(CIRCUMFERENCE * (1 - drawn)) } as CSSProperties;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
      style={style}
    >
      <circle className="ring__track" cx="50" cy="50" r={RADIUS} strokeWidth={STROKE} />
      <circle
        className="ring__value"
        cx="50"
        cy="50"
        r={RADIUS}
        strokeWidth={STROKE}
        strokeDasharray={CIRCUMFERENCE}
        transform="rotate(-90 50 50)"
      />
    </svg>
  );
}
