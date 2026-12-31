// The form of one day (Task 365). The day already logged is loaded into it; the save is based on that entry's revision.
import { useState, type FormEvent, type ReactElement } from 'react';
import { tHealth } from '@reps/i18n/health';
import { FLOWS, NOTE_MAX, SYMPTOMS, type CycleEntry, type CycleEntryInput, type Flow } from '@reps/domain-health/model';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { Button, Checkbox, ChoiceGroup, TextField, useDiscardGuard } from '../../../ui-kit/index.ts';

type Fields = Omit<CycleEntryInput, 'journalDate' | 'note' | 'flow'> & { note: string; flow: Flow | 'none' };

const EMPTY: Fields = { periodStart: false, periodEnd: false, flow: 'none', symptoms: [], note: '' };

const fieldsOf = (entry: CycleEntry | undefined): Fields =>
  entry
    ? {
        periodStart: entry.periodStart,
        periodEnd: entry.periodEnd,
        flow: entry.flow ?? 'none',
        symptoms: entry.symptoms,
        note: entry.note ?? '',
      }
    : EMPTY;

const sameFields = (a: Fields, b: Fields): boolean =>
  a.periodStart === b.periodStart &&
  a.periodEnd === b.periodEnd &&
  a.flow === b.flow &&
  a.note === b.note &&
  a.symptoms.length === b.symptoms.length &&
  a.symptoms.every((s) => b.symptoms.includes(s));

export interface CycleEntryFormProps {
  entries: ReadonlyArray<CycleEntry>;
  today: CivilDate;
  /** The day the form opens on. */
  initialDate: CivilDate;
  busy: boolean;
  onSave(entry: CycleEntryInput, baseRevision: number): Promise<boolean>;
}

export function CycleEntryForm({ entries, today, initialDate, busy, onSave }: CycleEntryFormProps): ReactElement {
  const entryOn = (day: string) => entries.find((e) => e.journalDate === day);
  const [date, setDate] = useState<string>(initialDate);
  // The date as typed: a date field reports every step (a day typed digit by digit), so it is applied on blur.
  const [dateDraft, setDateDraft] = useState<string | null>(null);
  const [fields, setFields] = useState<Fields>(() => fieldsOf(entryOn(initialDate)));
  const [touched, setTouched] = useState(false);
  const [dateError, setDateError] = useState<string>();
  const [emptyError, setEmptyError] = useState(false);
  // The revision the fields were loaded from.
  const [base, setBase] = useState(() => entryOn(initialDate)?.revision ?? 0);
  const [stale, setStale] = useState(false);
  const current = entryOn(date)?.revision ?? 0;
  if (!touched && current !== base) {
    setBase(current);
    setFields(fieldsOf(entryOn(date)));
  }
  const saved = fieldsOf(entryOn(date));
  const discard = useDiscardGuard(touched && !sameFields(fields, saved));

  const change = (next: Partial<Fields>) => {
    setTouched(true);
    setEmptyError(false);
    setFields((f) => ({ ...f, ...next }));
  };
  const pick = (day: string) => {
    // A logged day replaces the fields, and leaving one clears them; otherwise what was typed moves to the new date.
    const next = entryOn(day);
    if (next || entryOn(date)) {
      setFields(fieldsOf(next));
      setTouched(false);
    }
    setBase(next?.revision ?? 0);
    setStale(false);
    setDate(day);
    setDateError(undefined);
  };

  const commitDate = () => {
    if (dateDraft === null) return;
    setDateDraft(null);
    if (dateDraft !== date) pick(dateDraft);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // Enter in the date field: show that day first; the next press saves what is then on screen.
    if (dateDraft !== null && dateDraft !== date) return commitDate();
    const parsed = parseCivilDate(date);
    if (!parsed.ok || parsed.value > today) {
      setDateError(tHealth('health.entry.dateInvalid'));
      return;
    }
    const note = fields.note.trim();
    const flow = fields.flow === 'none' ? null : fields.flow;
    if (!fields.periodStart && !fields.periodEnd && !flow && fields.symptoms.length === 0 && note === '') {
      setEmptyError(true);
      return;
    }
    const entry: CycleEntryInput = { ...fields, journalDate: parsed.value, flow, note: note === '' ? null : note };
    // Changed elsewhere since the fields were loaded: say so once; a second save replaces it knowingly.
    if (current !== base) {
      setBase(current);
      setStale(true);
      return;
    }
    setStale(false);
    void onSave(entry, base).then((ok) => ok && setTouched(false));
  };

  return (
    <form noValidate onSubmit={submit}>
      <TextField
        type="date"
        label={tHealth('health.entry.date')}
        value={dateDraft ?? date}
        onChange={(day) => {
          setDateDraft(day);
          setDateError(undefined);
        }}
        onBlur={commitDate}
        {...(dateError ? { error: dateError } : {})}
      />
      <Checkbox
        label={tHealth('health.entry.periodStart')}
        checked={fields.periodStart}
        onChange={(periodStart) => change({ periodStart })}
      />
      <Checkbox
        label={tHealth('health.entry.periodEnd')}
        checked={fields.periodEnd}
        onChange={(periodEnd) => change({ periodEnd })}
      />
      <ChoiceGroup<Flow | 'none'>
        legend={tHealth('health.entry.flow')}
        appearance="radios"
        value={fields.flow}
        options={(['none', ...FLOWS] as const).map((value) => ({ value, label: tHealth(`health.flow.${value}`) }))}
        onChange={(flow) => change({ flow })}
      />
      <fieldset className="health__set">
        <legend className="field__label">{tHealth('health.entry.symptoms')}</legend>
        {SYMPTOMS.map((symptom) => (
          <Checkbox
            key={symptom}
            label={tHealth(`health.symptom.${symptom}`)}
            checked={fields.symptoms.includes(symptom)}
            onChange={(on) =>
              change({ symptoms: SYMPTOMS.filter((s) => (s === symptom ? on : fields.symptoms.includes(s))) })
            }
          />
        ))}
      </fieldset>
      <TextField
        multiline
        label={tHealth('health.entry.note')}
        value={fields.note}
        maxLength={NOTE_MAX}
        onChange={(note) => change({ note })}
      />
      {stale ? (
        <p role="alert" className="field__error">
          {tHealth('health.stale')}
        </p>
      ) : null}
      {emptyError ? (
        <p role="alert" className="field__error">
          {tHealth('health.entry.empty')}
        </p>
      ) : null}
      <Button variant="primary" type="submit" busy={busy}>
        {tHealth('health.entry.save')}
      </Button>
      {discard}
    </form>
  );
}
