// CMP-218 MacroBar (Task 754): one nutrient against its target, for example protein 92 of 140 g. The bar is decorative
// (hidden from assistive technology, as ProgressRing): the label and `valueText` carry the meaning. Above the target the
// bar is full and the text is never clamped; a fraction below 0 or not a number draws an empty bar.
import type { CSSProperties, ReactElement } from 'react';
import { KitStateView, READY, type KitState } from './KitState.tsx';

export type BarTone = 'brand' | 'accent' | 'fresh';

export interface MacroBarProps {
  label: string;
  /** Already formatted, for example "92 / 140 g". */
  valueText: string;
  /** Reached share of the target, 1 = the target. */
  fraction: number;
  tone?: BarTone;
  /** False without a target: no bar is drawn, which would read as 0% reached. */
  hasTarget?: boolean;
  state?: KitState;
  disabled?: boolean;
}

/** The share of the bar that is drawn: 0..1, 0 for a value that is not a number. */
export function drawnFraction(fraction: number): number {
  return Number.isFinite(fraction) ? Math.min(Math.max(fraction, 0), 1) : 0;
}

export function MacroBar({
  label,
  valueText,
  fraction,
  tone = 'brand',
  hasTarget = true,
  state = READY,
  disabled = false,
}: MacroBarProps): ReactElement {
  const style = { '--bar-fill': String(drawnFraction(fraction)) } as CSSProperties;
  return (
    <div
      className={['macro', `macro--${tone}`, disabled ? 'macro--disabled' : ''].filter(Boolean).join(' ')}
      aria-disabled={disabled || undefined}
      aria-busy={state.kind === 'loading' || undefined}
    >
      <div className="macro__row">
        <span className="macro__label">{label}</span>
        {state.kind === 'ready' ? <span className="macro__value">{valueText}</span> : null}
      </div>
      {state.kind !== 'ready' ? (
        <KitStateView state={state} rows={1} />
      ) : hasTarget ? (
        <span className="macro__track" aria-hidden="true">
          <span className="macro__fill" style={style} />
        </span>
      ) : null}
    </div>
  );
}
