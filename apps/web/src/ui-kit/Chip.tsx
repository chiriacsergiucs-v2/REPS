// CMP-219 Chip (Task 754): a small pill for a filter, a streak or a choice. With `onPress` it is a toggle button
// (aria-pressed when `selected` is set); without, static text. A selected chip shows a check, never colour alone.
import type { ReactElement } from 'react';
import { KitStateView, READY, type KitState } from './KitState.tsx';

export interface ChipProps {
  text: string;
  selected?: boolean;
  onPress?: () => void;
  state?: KitState;
  disabled?: boolean;
}

export function Chip({ text, selected, onPress, state = READY, disabled = false }: ChipProps): ReactElement {
  if (state.kind !== 'ready') {
    return (
      <span className="chip chip--state" aria-busy={state.kind === 'loading' || undefined}>
        <KitStateView state={state} rows={1} />
      </span>
    );
  }
  const className = ['chip', selected ? 'chip--selected' : '', disabled ? 'chip--disabled' : '']
    .filter(Boolean)
    .join(' ');
  const body = (
    <>
      {selected ? <span className="chip__check" aria-hidden="true" /> : null}
      {text}
    </>
  );
  if (!onPress) {
    return (
      <span className={className} aria-disabled={disabled || undefined}>
        {body}
      </span>
    );
  }
  return (
    <button
      type="button"
      className={className}
      aria-pressed={selected === undefined ? undefined : selected}
      aria-disabled={disabled || undefined}
      onClick={() => {
        if (!disabled) onPress();
      }}
    >
      {body}
    </button>
  );
}
