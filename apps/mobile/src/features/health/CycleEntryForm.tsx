// The form of one day (Task 365; native counterpart of apps/web/src/domains/health/ui/CycleEntryForm.tsx). The day
// already logged is loaded into it; the save is based on that entry's revision.
import { FLOWS, NOTE_MAX, SYMPTOMS, type CycleEntry, type CycleEntryInput, type Flow } from '@reps/domain-health';
import { tHealth } from '@reps/i18n/health';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { AppText, Button, Checkbox, ChoiceGroup, ErrorCaption, useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import { DateField } from '../DateField.tsx';
import { NoteField } from '../ui.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';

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

export function CycleEntryForm({ entries, today, initialDate, busy, onSave }: CycleEntryFormProps) {
  const theme = useTheme();
  const entryOn = (day: string) => entries.find((e) => e.journalDate === day);
  const [date, setDate] = useState<string>(initialDate);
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
  useConfirmLeave(touched && !sameFields(fields, fieldsOf(entryOn(date))));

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

  const submit = () => {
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
    <View style={{ gap: theme.spacing.space2 }}>
      <DateField
        label={tHealth('health.entry.date')}
        value={date}
        initial={today}
        onChange={pick}
        {...(dateError ? { errorText: dateError } : {})}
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
        value={fields.flow}
        options={(['none', ...FLOWS] as const).map((value) => ({ value, label: tHealth(`health.flow.${value}`) }))}
        onChange={(flow) => change({ flow })}
      />
      <View style={{ gap: theme.spacing.space1 }}>
        <AppText accessibilityRole="header">{tHealth('health.entry.symptoms')}</AppText>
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
      </View>
      <NoteField
        label={tHealth('health.entry.note')}
        value={fields.note}
        maxLength={NOTE_MAX}
        onChangeText={(note) => change({ note })}
      />
      {stale ? <ErrorCaption text={tHealth('health.stale')} /> : null}
      {emptyError ? <ErrorCaption text={tHealth('health.entry.empty')} /> : null}
      <Button label={tHealth('health.entry.save')} disabled={busy} onPress={submit} />
    </View>
  );
}
