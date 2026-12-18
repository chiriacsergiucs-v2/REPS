// CMP-217 StatTile (Task 754): one figure with its label, unit and an optional trend. The value arrives formatted
// (ro-RO, BR-006); the trend is text with an arrow, never colour alone (WCAG 1.4.1). A tile with `onPress` is a button.
import type { ReactElement } from 'react';
import { KitStateView, READY, type KitState } from './KitState.tsx';

export type Trend = { direction: 'up' | 'down' | 'flat'; text: string };

export interface StatTileProps {
  label: string;
  /** Already formatted value, for example "1.850". */
  value: string;
  unit?: string;
  trend?: Trend;
  state?: KitState;
  disabled?: boolean;
  onPress?: () => void;
}

const ARROW = { up: '↑', down: '↓', flat: '→' } as const;

export function StatTile({
  label,
  value,
  unit,
  trend,
  state = READY,
  disabled = false,
  onPress,
}: StatTileProps): ReactElement {
  const body =
    state.kind === 'ready' ? (
      <>
        <span className="stat__label">{label}</span>
        <span className="stat__value">
          <span className="stat__number">{value}</span>
          {unit ? <span className="stat__unit"> {unit}</span> : null}
        </span>
        {trend ? (
          <span className={['stat__trend', `stat__trend--${trend.direction}`].join(' ')}>
            <span aria-hidden="true">{ARROW[trend.direction]} </span>
            {trend.text}
          </span>
        ) : null}
      </>
    ) : (
      <>
        <span className="stat__label">{label}</span>
        <KitStateView state={state} rows={1} />
      </>
    );
  const className = ['stat', disabled ? 'stat--disabled' : ''].filter(Boolean).join(' ');
  if (onPress && state.kind === 'ready') {
    return (
      <button
        type="button"
        className={className}
        aria-disabled={disabled || undefined}
        onClick={() => {
          if (!disabled) onPress();
        }}
      >
        {body}
      </button>
    );
  }
  return (
    <div className={className} aria-disabled={disabled || undefined} aria-busy={state.kind === 'loading' || undefined}>
      {body}
    </div>
  );
}
