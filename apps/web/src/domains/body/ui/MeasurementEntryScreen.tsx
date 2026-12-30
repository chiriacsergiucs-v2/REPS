// Add or edit one measurement (Task 357, F-140): kind, value and journal date. A refusal is shown by its typed code;
// nothing is clamped (QG-15).
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { inputText } from '@reps/shared/decimal';
import { tBody } from '@reps/i18n/body';
import {
  kindKey,
  measurementErrorKey,
  MEASUREMENT_KINDS,
  unitOf,
  validateMeasurementValue,
  type Measurement,
  type MeasurementKind,
} from '@reps/domain-body/model';
import type { BodyData } from '@reps/domain-body/data';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate, type IanaZone } from '@reps/shared/time';
import {
  Button,
  ChoiceGroup,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  TextField,
  useDiscardGuard,
} from '../../../ui-kit/index.ts';
import './body.css';

export interface MeasurementEntryScreenProps {
  data: BodyData;
  accountId: AccountId;
  /** null adds a new measurement. */
  entryId: Uuid | null;
  today: CivilDate;
  zone: IanaZone;
  onSaved(): void;
}

export function MeasurementEntryScreen(props: MeasurementEntryScreenProps): ReactElement {
  const { data, accountId, entryId, today, zone, onSaved } = props;
  const [current, setCurrent] = useState<Measurement | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [kind, setKind] = useState<MeasurementKind | null>(null);
  const [value, setValue] = useState('');
  const [date, setDate] = useState<string>(today);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const guard = useDiscardGuard(dirty);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (entryId === null) return;
    let live = true;
    void data.listMeasurements({ accountId }).then((result) => {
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
  }, [data, accountId, entryId, attempt]);

  const edited =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      setDirty(true);
      set(v);
    };

  const send = async () => {
    setMessage(null);
    if (kind === null) return setMessage(tBody('body.measure.kind'));
    const parsed = validateMeasurementValue(kind, value);
    if (!parsed.ok) return setMessage(tBody(measurementErrorKey(parsed.error)));
    const day = parseCivilDate(date);
    if (!day.ok) return setMessage(tBody('body.error.date'));
    const input = {
      edit: current ? { entryId: current.id, baseRevision: current.revision } : null,
      input: { kind, value: parsed.value, unit: unitOf(kind), journalDate: day.value, entryZone: zone },
    };
    setBusy(true);
    const saved = await runWithPending(
      pendingKey(accountId, 'body_save_measurement', current?.id ?? 'new', kind, day.value, parsed.value),
      input,
      (operationId) => data.saveMeasurement(input, { operationId, accountId }),
    );
    setBusy(false);
    if (saved.ok) {
      setDirty(false);
      // After the guard has let go, so leaving does not ask.
      return setTimeout(onSaved, 0);
    }
    setMessage(tBody(measurementErrorKey(saved.error)));
    if (saved.error.kind === 'stale_revision') reload();
  };

  const loading = entryId !== null && current === null;

  return (
    <div className="screen body-measure">
      {guard}
      <ScreenTitle>{tBody(entryId === null ? 'body.measure.add' : 'body.measure.edit')}</ScreenTitle>
      {failed ? (
        <ReadError
          text={failed.error.kind === 'not_found' ? tBody('body.error.notFound') : readFailureText(failed.error)}
          onRetry={() => {
            setFailed(null);
            reload();
          }}
        />
      ) : null}
      {loading && !failed ? <LoadingState rows={3} /> : null}
      {loading ? null : (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) void send();
          }}
        >
          <ChoiceGroup
            legend={tBody('body.measure.kind')}
            appearance="radios"
            value={kind}
            options={MEASUREMENT_KINDS.map((k) => ({ value: k, label: tBody(kindKey(k)) }))}
            onChange={edited(setKind)}
          />
          <TextField
            label={tBody('body.measure.value', { unit: unitOf(kind ?? 'waist') })}
            inputMode="decimal"
            value={value}
            onChange={edited(setValue)}
          />
          <TextField label={tBody('body.measure.date')} type="date" value={date} onChange={edited(setDate)} />
          {message ? (
            <p role="alert" className="field__error">
              {message}
            </p>
          ) : null}
          <Button variant="primary" type="submit" busy={busy}>
            {tBody('body.measure.save')}
          </Button>
        </form>
      )}
    </div>
  );
}
