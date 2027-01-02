// The energy goal block: the ring and the logged energy as a numeral next to the goal. The one drawing of it, shared by
// the food day (F-093) and the journal's goals widget (ADR-053), so the logged figure is written once.
import type { ReactElement, ReactNode } from 'react';
import { ProgressRing, type RingTone } from '../../../ui-kit/index.ts';
import { formatPercent } from '@reps/i18n';
import './food.css';

export function EnergyGoal(props: {
  /** Reached share of the goal; null draws no ring (nothing logged to compare). */
  fraction: number | null;
  tone?: RingTone;
  /** The logged energy; null where the block above already shows it. */
  figure: string | null;
  caption: ReactNode;
}): ReactElement {
  const { fraction, tone = 'move', figure, caption } = props;
  return (
    <div className="food__energy-goal">
      {fraction === null ? null : (
        <div className="food__hero-ring">
          <ProgressRing fraction={fraction} tone={tone} size={96} />
          {/* The figures beside it say the same; the percent is drawing only. */}
          <span className="food__hero-percent" aria-hidden="true">
            {formatPercent(Math.round(fraction * 100))}
          </span>
        </div>
      )}
      <p className="food__totals">
        {figure === null ? null : (
          <>
            <strong className="food__metric">{figure}</strong>{' '}
          </>
        )}
        {caption}
      </p>
    </div>
  );
}
