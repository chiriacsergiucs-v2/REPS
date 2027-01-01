// The native add and edit screen of one measurement (Task 357, F-141; web: MeasurementEntryScreen). A refusal is shown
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
import { valueText } from '@reps/app-core/body';
import { t } from '@reps/i18n';
import { tBody, type BodyKey } from '@reps/i18n/body';
import { inputText } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { parseCivilDate } from '@reps/shared/time';
import { AppText, BackControl, Button, ChoiceGroup, Screen, StatusBanner, TextField } from '@reps/ui-native';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { ConflictPanel } from '../ConflictPanel.tsx';
import { DateField } from '../DateField.tsx';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { useSingleFlight } from '../use-single-flight.ts';

const storedText = (m: Measurement) => `${tBody(kindKey(m.kind))} · ${valueText(m)}`;
const back = () => (router.canGoBack() ? router.back() : router.replace('/measurements'));

export function MeasurementEntryScreen({ entryId }: { entryId: Uuid | null }) {
  const { accountId, zone, today } = useJournalContext();
  const [current, setCurrent] = useState<Measurement | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The stored row a save lost to; the typed values stay until the person picks (BR-020).
  const [conflict, setConflict] = useState<Measurement | null>(null);
  const [kind, setKind] = useState<MeasurementKind | null>(null);
  const [value, setValue] = useState('');
  const [date, setDate] = useState<string>(today);
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<BodyKey | null>(null);
  const [busy, once] = useSingleFlight();
  const left = useRef(false);
  useConfirmLeave(dirty, left);

  const fill = (m: Measurement) => {
    setCurrent(m);
    setKind(m.kind);
    setValue(inputText(m.value));
    setDate(m.journalDate);
  };

  useEffect(() => {
    if (entryId === null || accountId === null) return;
    let live = true;
    void bodyData.listMeasurements({ accountId }).then((result) => {
      if (!live) return;
      if (!result.ok) return setFailed({ error: result.error });
      const found = result.value.find((m) => m.id === entryId);
      if (!found) return setFailed({ error: { kind: 'not_found' } });
      setFailed(null);
      fill(found);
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

  const send = async (base: Measurement | null = current) => {
    if (accountId === null) return;
    setMessage(null);
    if (kind === null) return setMessage('body.measure.kindRequired');
    const parsed = validateMeasurementValue(kind, value);
    if (!parsed.ok) return setMessage(measurementErrorKey(parsed.error));
    const day = parseCivilDate(date);
    if (!day.ok) return setMessage('body.error.date');
    const input = {
      edit: base ? { entryId: base.id, baseRevision: base.revision } : null,
      input: { kind, value: parsed.value, unit: unitOf(kind), journalDate: day.value, entryZone: zone },
    };
    const saved = await runWithPending(
      pendingKey(accountId, 'body_save_measurement', base?.id ?? 'new', kind, day.value, parsed.value),
      input,
      (operationId) => bodyData.saveMeasurement(input, { operationId, accountId }),
    );
    if (saved.ok) {
      left.current = true;
      return back();
    }
    if (saved.error.kind === 'stale_revision') {
      setCurrent(saved.error.current);
      return setConflict(saved.error.current);
    }
    setMessage(measurementErrorKey(saved.error));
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
      {conflict ? (
        <ConflictPanel
          disabled={busy}
          onReapply={() => {
            setConflict(null);
            once(() => send(conflict));
          }}
          onDrop={() => {
            fill(conflict);
            setDirty(false);
            setConflict(null);
          }}
        >
          <AppText>{storedText(conflict)}</AppText>
        </ConflictPanel>
      ) : null}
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
          <Button label={tBody('body.measure.save')} disabled={busy} onPress={() => once(() => send())} />
        </>
      )}
    </Screen>
  );
}
