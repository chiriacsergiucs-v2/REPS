// CMP-220 WeekStrip (Task 754): seven days in a row, each with its own state, to move between days. A list of buttons
// in a named group; the chosen day has aria-current="date"; each day's state is text (`statusText`), never only a dot.
import type { ReactElement } from 'react';
import { KitStateView, READY, type KitState } from './KitState.tsx';

export type WeekDay = {
  /** Civil date, YYYY-MM-DD. */
  date: string;
  /** Already translated short weekday, for example "L". */
  weekday: string;
  /** Already formatted day of the month, for example "8". */
  dayNumber: string;
  status: 'none' | 'logged' | 'goal';
  /** Already translated full name of the day and its state, for example "luni 8 decembrie, ai notat mâncare". */
  statusText: string;
};

export interface WeekStripProps {
  /** Already translated name of the group, for example "Săptămâna". */
  label: string;
  days: readonly WeekDay[];
  selected: string;
  onSelect: (date: string) => void;
  state?: KitState;
  disabled?: boolean;
}

export function WeekStrip({
  label,
  days,
  selected,
  onSelect,
  state = READY,
  disabled = false,
}: WeekStripProps): ReactElement {
  if (state.kind !== 'ready') {
    return (
      <div className="week" role="group" aria-label={label} aria-busy={state.kind === 'loading' || undefined}>
        <KitStateView state={state} rows={1} />
      </div>
    );
  }
  return (
    <div className="week" role="group" aria-label={label} aria-disabled={disabled || undefined}>
      <ul className="week__days">
        {days.map((day) => (
          <li key={day.date}>
            <button
              type="button"
              className={['week__day', `week__day--${day.status}`].join(' ')}
              aria-current={day.date === selected ? 'date' : undefined}
              aria-label={day.statusText}
              aria-disabled={disabled || undefined}
              onClick={() => {
                if (!disabled) onSelect(day.date);
              }}
            >
              <span className="week__weekday" aria-hidden="true">
                {day.weekday}
              </span>
              <span className="week__number" aria-hidden="true">
                {day.dayNumber}
              </span>
              <span className="week__mark" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
