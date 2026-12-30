// The native add and edit screen of one measurement (Task 357, F-140; web: MeasurementEntryScreen). A refusal is shown
// by its typed code; nothing is clamped (QG-15).
import {
  bodyData,
  kindKey,
  measurementErrorKey,
  MEASUREMENT_KINDS,
  unitOf,
  validateMeasurementValue,
  type Measurement,
  type MeasurementKind,
} from '@reps/domain-body';
import { t } from '@reps/i18n';
import { tBody, type BodyKey } from '@reps/i18n/body';
import { inputText } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { parseCivilDate } from '@reps/shared/time';
import { AppText, BackControl, Button, ChoiceGroup, Screen, StatusBanner, TextField } from '@reps/ui-native';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { useSingleFlight } from '../use-single-flight.ts';

const back = () => (router.canGoBack() ? router.back() : router.replace('/measurements'));

export function MeasurementEntryScreen({ entryId }: { entryId: Uuid | null }) {
  const { accountId, zone, today } = useJournalContext();
  const [current, setCurrent] = useState<Measurement | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [kind, setKind] = useState<MeasurementKind | null>(null);
  const [value, setValue] = useState('');
  const [date, setDate] = useState<string>(today);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<BodyKey | null>(null);
  const [busy, once] = useSingleFlight();
  const left = useRef(false);
  useConfirmLeave(dirty, left);

  useEffect(() => {
    if (entryId === null || accountId === null) return;
    let live = true;
    void bodyData.listMeasurements({ accountId }).then((result) => {
      if (!live) return;
      if (!result.ok) return setFailed({ error: result.error });
      const found = result.value.find((m) => m.id === entryId);
      if (!found) return setFailed({ error: { kind: 'not_found' } });
      setFailed(null);
      setCurrent(found);
      setKind(found.kind);
      setValue(inputText(found.value));
      setDate(found.journalDate);
    });
    return () => {
      live = false;
    };
  }, [accountId, entryId, attempt]);

  const edited =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      setDirty(true);
      set(v);
    };

  const send = async () => {
    if (accountId === null) return;
    setMessage(null);
    if (kind === null) return setMessage('body.measure.kind');
    const parsed = validateMeasurementValue(kind, value);
    if (!parsed.ok) return setMessage(measurementErrorKey(parsed.error));
    const day = parseCivilDate(date);
    if (!day.ok) return setMessage('body.error.date');
    const input = {
      edit: current ? { entryId: current.id, baseRevision: current.revision } : null,
      input: { kind, value: parsed.value, unit: unitOf(kind), journalDate: day.value, entryZone: zone },
    };
    const saved = await runWithPending(
      pendingKey(accountId, 'body_save_measurement', current?.id ?? 'new', kind, day.value, parsed.value),
      input,
      (operationId) => bodyData.saveMeasurement(input, { operationId, accountId }),
    );
    if (saved.ok) {
      left.current = true;
      return back();
    }
    setMessage(measurementErrorKey(saved.error));
    if (saved.error.kind === 'stale_revision') setAttempt((n) => n + 1);
  };

  const loading = entryId !== null && current === null;

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={back} />
      <AppText variant="title">{tBody(entryId === null ? 'body.measure.add' : 'body.measure.edit')}</AppText>
      {failed ? (
        <RetryBlock
          error={failed.error}
          {...(failed.error.kind === 'not_found' ? { text: tBody('body.error.notFound') } : {})}
          onRetry={() => {
            setFailed(null);
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}
      {loading && !failed ? <LoadingLine /> : null}
      {loading ? null : (
        <>
          <ChoiceGroup
            legend={tBody('body.measure.kind')}
            value={kind}
            options={MEASUREMENT_KINDS.map((k) => ({ value: k, label: tBody(kindKey(k)) }))}
            onChange={edited(setKind)}
          />
          <TextField
            label={tBody('body.measure.value', { unit: unitOf(kind ?? 'waist') })}
            value={value}
            keyboardType="decimal-pad"
            onChangeText={edited(setValue)}
          />
          <DateField label={tBody('body.measure.date')} value={date} initial={today} onChange={edited(setDate)} />
          {message ? <StatusBanner tone="error" message={tBody(message)} /> : null}
          <Button label={tBody('body.measure.save')} disabled={busy} onPress={() => once(send)} />
        </>
      )}
    </Screen>
  );
}
