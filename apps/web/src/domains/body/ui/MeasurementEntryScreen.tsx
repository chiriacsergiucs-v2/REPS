// Add or edit one measurement (Task 357, F-141): kind, value and journal date. A refusal is shown by its typed code;
// nothing is clamped (QG-15).
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { valueText } from '@reps/app-core/body';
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
  ConflictPanel,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  TextField,
  useDiscardGuard,
  useLoad,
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
  // The stored row a save lost to; the typed values stay until the person picks (BR-020).
  const [conflict, setConflict] = useState<Measurement | null>(null);
  const [kind, setKind] = useState<MeasurementKind | null>(null);
  const [value, setValue] = useState('');
  const [date, setDate] = useState<string>(today);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const guard = useDiscardGuard(dirty);
  // Leaves in an effect after the guard's own, so a saved form is never asked about.
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (done) onSaved();
  }, [done, onSaved]);
  // No refetch on focus: a silent new revision would overwrite another device's change.
  const [load, reload] = useLoad(
    useCallback(() => data.listMeasurements({ accountId }), [data, accountId]),
    { refocus: false },
  );
  const filled = useRef(false);
  const fill = (m: Measurement) => {
    setCurrent(m);
    setKind(m.kind);
    setValue(inputText(m.value));
    setDate(m.journalDate);
  };
  const found = load.status === 'ready' ? load.value.find((m) => m.id === entryId) : undefined;

  useEffect(() => {
    if (!found || filled.current) return;
    filled.current = true;
    fill(found);
  }, [found]);

  const edited =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      setDirty(true);
      set(v);
    };

  const send = async (base: Measurement | null = current) => {
    setMessage(null);
    if (kind === null) return setMessage(tBody('body.measure.kindRequired'));
    const parsed = validateMeasurementValue(kind, value);
    if (!parsed.ok) return setMessage(tBody(measurementErrorKey(parsed.error)));
    const day = parseCivilDate(date);
    if (!day.ok) return setMessage(tBody('body.error.date'));
    const input = {
      edit: base ? { entryId: base.id, baseRevision: base.revision } : null,
      input: { kind, value: parsed.value, unit: unitOf(kind), journalDate: day.value, entryZone: zone },
    };
    setBusy(true);
    const saved = await runWithPending(
      pendingKey(accountId, 'body_save_measurement', base?.id ?? 'new', kind, day.value, parsed.value),
      input,
      (operationId) => data.saveMeasurement(input, { operationId, accountId }),
    );
    setBusy(false);
    if (saved.ok) {
      setDirty(false);
      return setDone(true);
    }
    if (saved.error.kind === 'stale_revision') {
      setCurrent(saved.error.current);
      return setConflict(saved.error.current);
    }
    setMessage(tBody(measurementErrorKey(saved.error)));
  };

  const loading = entryId !== null && current === null;
  const gone = entryId !== null && load.status === 'ready' && !found && current === null;
  const stored = (m: Measurement) => `${tBody(kindKey(m.kind))} · ${valueText(m)}`;

  return (
    <div className="screen body-measure">
      {guard}
      <ScreenTitle>{tBody(entryId === null ? 'body.measure.add' : 'body.measure.edit')}</ScreenTitle>
      {entryId !== null && load.status === 'error' ? (
        <ReadError text={readFailureText(load.error)} onRetry={reload} />
      ) : null}
      {gone ? <ReadError text={tBody('body.error.notFound')} onRetry={reload} /> : null}
      {loading && load.status === 'loading' ? <LoadingState rows={3} /> : null}
      {conflict ? (
        <ConflictPanel
          current={<p>{stored(conflict)}</p>}
          mine={<p>{[kind ? tBody(kindKey(kind)) : '', value, date].filter(Boolean).join(' · ')}</p>}
          onReapply={() => {
            const base = conflict;
            setConflict(null);
            void send(base);
          }}
          onDrop={() => {
            fill(conflict);
            setDirty(false);
            setConflict(null);
          }}
        />
      ) : null}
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
