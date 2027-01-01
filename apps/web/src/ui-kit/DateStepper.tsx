// CMP-022 DateStepper: previous / next day or month with the current value in a polite live region. Arithmetic is
// civil-date arithmetic from src/shared (ADR-013); the container's onChange replaces the route (UI-D03).
import { useRef, useState, type ReactElement, type ReactNode } from 'react';
import { formatCivilDate, formatMonth, t } from '@reps/i18n';
import { addDays, addMonths, type CivilDate, type CivilMonth } from '@reps/shared/time';
import { Icon } from './Icon.tsx';

export type DateStepperProps =
  | {
      mode: 'day';
      value: CivilDate;
      today: CivilDate;
      onChange: (d: CivilDate) => void;
      /** Makes the shown date the date picker itself: the native date input lies over the text. */
      onPick?: (raw: string) => void;
      /** A control kept on the same line, after "next day". */
      after?: ReactNode;
    }
  | { mode: 'month'; value: CivilMonth; onChange: (m: CivilMonth) => void }
  /** `value` is the Monday of the week. */
  | { mode: 'week'; value: CivilDate; onChange: (monday: CivilDate) => void };

export function DateStepper(props: DateStepperProps): ReactElement {
  const label =
    props.mode === 'day'
      ? formatCivilDate(props.value, 'long')
      : props.mode === 'month'
        ? formatMonth(props.value)
        : t('schedule.week', {
            start: formatCivilDate(props.value, 'dayMonth'),
            end: formatCivilDate(addDays(props.value, 6), 'dayMonth'),
          });
  const previous = { day: 'date.prevDay', month: 'date.prevMonth', week: 'schedule.weekPrev' } as const;
  const next = { day: 'date.nextDay', month: 'date.nextMonth', week: 'schedule.weekNext' } as const;
  // A date typed on the keyboard is held until Enter or leaving the field: each segment change is a whole date, and
  // acting on it would interrupt the typing (WCAG 3.2.2). The browser's picker (pointer) acts at once.
  const [draft, setDraft] = useState<string | null>(null);
  const typing = useRef(false);
  const commit = () => {
    if (draft === null || props.mode !== 'day') return;
    setDraft(null);
    props.onPick?.(draft);
  };
  const step = (n: number) => {
    if (props.mode === 'day') props.onChange(addDays(props.value, n));
    else if (props.mode === 'month') props.onChange(addMonths(props.value, n));
    else props.onChange(addDays(props.value, 7 * n));
  };
  return (
    <div className="stepper">
      <button
        type="button"
        className="btn btn--secondary btn--icon"
        aria-label={t(previous[props.mode])}
        onClick={() => step(-1)}
      >
        <Icon name="chevron-left" />
      </button>
      <span className="stepper__value">
        <span aria-live="polite">{label}</span>
        {props.mode === 'day' && props.onPick ? (
          <input
            type="date"
            className="stepper__pick"
            aria-label={t('date.pick')}
            value={draft ?? props.value}
            onChange={(e) => {
              if (typing.current) setDraft(e.target.value);
              else props.onPick?.(e.target.value);
            }}
            // A desktop browser opens its calendar only from the input's own icon, which is not visible here.
            // A press must not uncover the input (:focus-visible matches it too): only the keyboard does.
            onPointerDown={(e) => {
              e.currentTarget.dataset.pointer = 'true';
              typing.current = false;
            }}
            onKeyDown={(e) => {
              delete e.currentTarget.dataset.pointer;
              typing.current = true;
              if (e.key === 'Enter') commit();
            }}
            onBlur={(e) => {
              delete e.currentTarget.dataset.pointer;
              typing.current = false;
              commit();
            }}
            onClick={(e) => {
              try {
                e.currentTarget.showPicker?.();
              } catch {
                // Refused by the browser: the field still takes a typed date.
              }
            }}
          />
        ) : null}
      </span>
      <button
        type="button"
        className="btn btn--secondary btn--icon"
        aria-label={t(next[props.mode])}
        onClick={() => step(1)}
      >
        <Icon name="chevron-right" />
      </button>
      {props.mode === 'day' ? props.after : null}
    </div>
  );
}
