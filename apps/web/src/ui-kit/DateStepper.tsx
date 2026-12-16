// CMP-022 DateStepper: previous / next day or month with the current value in a polite live region. Arithmetic is
// civil-date arithmetic from src/shared (ADR-013); the container's onChange replaces the route (UI-D03).
import type { ReactElement } from 'react';
import { formatCivilDate, formatMonth, t } from '../platform/i18n/index.ts';
import { addDays, addMonths, type CivilDate, type CivilMonth } from '../shared/time.ts';
import { Icon } from './Icon.tsx';

export type DateStepperProps =
  | { mode: 'day'; value: CivilDate; today: CivilDate; onChange: (d: CivilDate) => void }
  | { mode: 'month'; value: CivilMonth; onChange: (m: CivilMonth) => void };

export function DateStepper(props: DateStepperProps): ReactElement {
  const day = props.mode === 'day';
  const label = day ? formatCivilDate(props.value, 'long') : formatMonth(props.value);
  const step = (n: number) => {
    if (props.mode === 'day') props.onChange(addDays(props.value, n));
    else props.onChange(addMonths(props.value, n));
  };
  return (
    <div className="stepper">
      <button
        type="button"
        className="btn btn--secondary btn--icon"
        aria-label={t(day ? 'date.prevDay' : 'date.prevMonth')}
        onClick={() => step(-1)}
      >
        <Icon name="chevron-left" />
      </button>
      <span className="stepper__value" aria-live="polite">
        {label}
      </span>
      <button
        type="button"
        className="btn btn--secondary btn--icon"
        aria-label={t(day ? 'date.nextDay' : 'date.nextMonth')}
        onClick={() => step(1)}
      >
        <Icon name="chevron-right" />
      </button>
    </div>
  );
}
