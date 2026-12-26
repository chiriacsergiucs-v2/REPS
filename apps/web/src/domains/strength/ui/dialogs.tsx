// The strength dialogs: SCR-024 ExercisePicker, SCR-025 Plates, SCR-026 RestTimer, SCR-027 Reminder, SCR-028 Rename
// (screens.md; SCR-029 ResumeOrDiscard is in ResumeOrDiscardDialog.tsx). Each one writes through one command with a fresh operation id; errors are
// shown in place and never thrown (QG-15). No default bar mass, plate set or rest duration is offered (D-328, D-331).
import { plateResultLines } from '@reps/app-core/strength';
import { useRef, useId, useState, type ComponentType, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import {
  Button,
  Checkbox,
  ChoiceGroup,
  Dialog,
  NumberField,
  TextField,
  useToast,
  useFocusAfterRemoval,
  useFocusRefusal,
} from '../../../ui-kit/index.ts';
import {
  calculatePlates,
  plateFormOf,
  findSameName,
  LOAD_UNITS,
  searchExerciseList,
  validateDuration,
  validateExerciseName,
  type Equipment,
  type Exercise,
  type LoadUnit,
  type PlateResult,
  type Reminder,
  type RestTimer,
} from '@reps/domain-strength/model';
import type { CatalogProps } from './catalog.tsx';
import type { PlaceParts } from './places.tsx';
import { commandText, Problem, sendOnce, type StrengthContext } from './shared.tsx';
import './strength.css';

const unitOptions = LOAD_UNITS.map((u) => ({ value: u, label: u }));

/** SCR-024: search the client's exercises or create one by name (C-ST-02; online only, F-007 E2). */
export function ExercisePicker(props: {
  ctx: StrengthContext;
  open: boolean;
  exercises: ReadonlyArray<Exercise>;
  /** F-052 place choice (Task 294), passed only by a build that enables it (T-201). */
  places?: PlaceParts | undefined;
  /** The shared catalog under the own list (Task 932), passed only by a build with F-007 (T-201). */
  Catalog?: ComponentType<CatalogProps> | undefined;
  /** A failed read of the exercises or settings, with its Retry: the dialog covers the screen's own message. */
  loadError?: ReactElement | null;
  onPick: (exercise: Exercise) => void;
  onCreated: (exercise: Exercise) => void;
  onClose: () => void;
}): ReactElement | null {
  const { ctx, open, exercises, places, Catalog, loadError, onPick, onCreated, onClose } = props;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The equipment of the chosen place; null shows every exercise.
  const [placeTags, setPlaceTags] = useState<ReadonlyArray<string> | null>(null);
  const available = places && placeTags ? places.filter(exercises, placeTags) : exercises;
  const hidden = exercises.length - available.length;
  const matches = searchExerciseList(text, available);
  const same = findSameName(text, exercises);
  const typed = validateExerciseName(text);

  const create = async () => {
    if (!typed.ok) return;
    setBusy(true);
    const created = await sendOnce(ctx.accountId, 'createExercise', typed.value, (o) =>
      ctx.data.createExercise(typed.value, o),
    );
    setBusy(false);
    if (!created.ok) return setError(commandText(created.error));
    onCreated(created.value.exercise);
  };

  return (
    <Dialog title={t('picker.title')} open={open} onClose={onClose}>
      {/* No screen tags exercises yet: with none tagged the choice would change nothing, so it is not offered. */}
      {places && exercises.some((e) => e.equipmentNeeded?.length) ? (
        <places.Choice accountId={ctx.accountId} onTags={setPlaceTags} />
      ) : null}
      <TextField label={t('picker.search')} value={text} onChange={(v) => (setText(v), setError(null))} />
      {loadError}
      {exercises.length === 0 && text.trim() === '' && !loadError ? <p>{t('picker.empty')}</p> : null}
      {matches.length > 0 ? (
        <ul className="strength__list">
          {matches.map((exercise) => (
            <li key={exercise.id}>
              <button type="button" className="btn btn--secondary" onClick={() => onPick(exercise)}>
                <span className="btn__label">{exercise.name}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : text.trim() !== '' ? (
        <p>{t('picker.noMatch')}</p>
      ) : null}
      {places && hidden > 0 ? <p>{places.hiddenText(hidden)}</p> : null}
      {same ? (
        <p>{t('picker.exists', { name: same.name })}</p>
      ) : typed.ok ? (
        ctx.online ? (
          <Button variant="primary" busy={busy} onPress={() => void create()}>
            {t('picker.create', { name: typed.value })}
          </Button>
        ) : (
          <p role="status">{t('picker.offlineCreate')}</p>
        )
      ) : null}
      <Problem text={error} />
      {Catalog ? <Catalog ctx={ctx} query={text} exercises={exercises} onCreated={onCreated} /> : null}
    </Dialog>
  );
}

/** SCR-028: C-ST-03; the history stays with the exercise (AC-F007-04). */
export function RenameDialog(props: {
  ctx: StrengthContext;
  exercise: Exercise | null;
  onRenamed: (exercise: Exercise) => void;
  onClose: () => void;
}): ReactElement | null {
  const { ctx, exercise, onRenamed, onClose } = props;
  const [text, setText] = useState(exercise?.name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [box, refused] = useFocusRefusal<HTMLDivElement>();
  const refuse = (message: string) => {
    setError(message);
    refused();
  };
  if (!exercise) return null;

  const save = async () => {
    const typed = validateExerciseName(text);
    if (!typed.ok) return refuse(t('exercise.nameRequired'));
    setBusy(true);
    const done = await sendOnce(
      ctx.accountId,
      'renameExercise',
      { id: exercise.id, rev: exercise.revision, name: typed.value },
      (o) =>
        ctx.data.renameExercise({ exerciseId: exercise.id, baseRevision: exercise.revision, name: typed.value }, o),
    );
    setBusy(false);
    if (done.ok) return onRenamed(done.value);
    const e = done.error;
    if (e.kind === 'invalid' && e.code === 'name_taken') return refuse(t('rename.duplicate'));
    refuse(commandText(e));
  };

  return (
    <Dialog
      title={t('rename.title')}
      open
      dirty={text !== exercise.name}
      onClose={onClose}
      footer={
        <Button variant="primary" busy={busy} onPress={() => void save()}>
          {t('action.save')}
        </Button>
      }
    >
      <div ref={box} style={{ display: 'contents' }}>
        <TextField
          label={t('rename.label')}
          value={text}
          onChange={setText}
          hint={t('rename.history')}
          {...(error ? { error } : {})}
        />
      </div>
    </Dialog>
  );
}

/** SCR-027: C-ST-21 / C-ST-22; a private cue, never shown to a trainer (AC-F056-02). */
export function ReminderDialog(props: {
  ctx: StrengthContext;
  exercise: Exercise | null;
  reminder: Reminder | null;
  onChanged: (reminder: Reminder) => void;
  onClose: () => void;
}): ReactElement | null {
  const { ctx, exercise, reminder, onChanged, onClose } = props;
  const toast = useToast();
  const live = reminder && reminder.deletedAt === null ? reminder : null;
  const [text, setText] = useState(live?.body ?? '');
  const [error, setError] = useState<string | null>(null);
  const [box, refused] = useFocusRefusal<HTMLDivElement>();
  const removing = useRef(false);
  const refuse = (message: string) => {
    setError(message);
    refused();
  };
  if (!exercise) return null;

  const save = async () => {
    if (text.trim() === '') return; // UIAC-SCR027-02: nothing is sent
    const done = await sendOnce(
      ctx.accountId,
      'saveReminder',
      { id: exercise.id, rev: reminder?.revision ?? 0, body: text },
      (o) => ctx.data.saveReminder({ exerciseId: exercise.id, baseRevision: reminder?.revision ?? 0, body: text }, o),
    );
    if (!done.ok) return refuse(commandText(done.error));
    onChanged(done.value);
    onClose();
  };
  const remove = async () => {
    if (!live || removing.current) return;
    removing.current = true;
    const done = await sendOnce(ctx.accountId, 'deleteReminder', { id: exercise.id, rev: live.revision }, (o) =>
      ctx.data.setReminderDeleted({ exerciseId: exercise.id, baseRevision: live.revision, deleted: true }, o),
    );
    removing.current = false;
    if (!done.ok) return refuse(commandText(done.error));
    const removed: Reminder = { ...live, ...done.value };
    onChanged(removed);
    onClose();
    // The dialog is closed, so a failed Undo is reported in a toast; its retry resends the held operation id.
    const undo = async () => {
      const back = await sendOnce(ctx.accountId, 'restoreReminder', { id: exercise.id, rev: removed.revision }, (o) =>
        ctx.data.setReminderDeleted({ exerciseId: exercise.id, baseRevision: removed.revision, deleted: false }, o),
      );
      if (back.ok) return onChanged({ ...removed, ...back.value });
      // A definitive refusal (stale revision, missing) would fail again: retry only when the answer can change.
      const retryable = ['offline', 'unconfirmed', 'unauthenticated'].includes(back.error.kind);
      toast.show({
        text: commandText(back.error),
        tone: 'info',
        ...(retryable ? { action: { label: t('action.retry'), onPress: () => void undo() } } : {}),
      });
    };
    toast.show({
      text: t('reminder.removed'),
      tone: 'info',
      action: { label: t('action.undoDelete'), onPress: () => void undo() },
    });
  };

  return (
    <Dialog
      title={t('reminder.title', { exercise: exercise.name })}
      open
      dirty={text !== (live?.body ?? '')}
      onClose={onClose}
      footer={
        <>
          {live ? (
            <Button variant="danger" onPress={() => void remove()}>
              {t('reminder.remove')}
            </Button>
          ) : null}
          <Button variant="primary" onPress={() => void save()}>
            {t('action.save')}
          </Button>
        </>
      }
    >
      <p>{t('reminder.private')}</p>
      <div ref={box} style={{ display: 'contents' }}>
        <TextField label={t('reminder.text')} value={text} onChange={setText} multiline {...(error ? { error } : {})} />
      </div>
    </Dialog>
  );
}

/** SCR-026: C-ST-15; off until enabled with a typed duration (D-328). */
export function RestTimerDialog(props: {
  ctx: StrengthContext;
  exercise: Exercise | null;
  timer: RestTimer | null;
  onChanged: (timer: RestTimer) => void;
  onClose: () => void;
}): ReactElement | null {
  const { ctx, exercise, timer, onChanged, onClose } = props;
  const [enabled, setEnabled] = useState(timer?.enabled ?? false);
  const seconds = timer?.durationSeconds ?? null;
  const [min, setMin] = useState(seconds === null ? '' : String(Math.floor(seconds / 60)));
  const [sec, setSec] = useState(seconds === null ? '' : String(seconds % 60));
  const [error, setError] = useState<string | null>(null);
  const [refusedDuration, setRefusedDuration] = useState(false);
  const [box, refused] = useFocusRefusal<HTMLFieldSetElement>();
  const errorId = useId();
  // What the dialog opened with: anything else is unsaved input.
  const [opening] = useState(() => JSON.stringify([enabled, min, sec]));
  if (!exercise) return null;

  const save = async () => {
    setRefusedDuration(false);
    let duration: number | null = timer?.durationSeconds ?? null;
    if (enabled || min.trim() !== '' || sec.trim() !== '') {
      const valid = validateDuration(min, sec);
      if (!valid.ok) {
        setRefusedDuration(true);
        setError(t('timer.durationInvalid'));
        return refused();
      }
      duration = valid.value;
    }
    const done = await sendOnce(
      ctx.accountId,
      'setRestTimer',
      { id: exercise.id, rev: timer?.revision ?? 0, enabled, duration },
      (o) =>
        ctx.data.setRestTimer(
          { exerciseId: exercise.id, baseRevision: timer?.revision ?? 0, enabled, durationSeconds: duration },
          o,
        ),
    );
    if (!done.ok) return setError(commandText(done.error));
    onChanged(done.value);
    onClose();
  };

  return (
    <Dialog
      title={t('timer.title', { exercise: exercise.name })}
      open
      dirty={JSON.stringify([enabled, min, sec]) !== opening}
      onClose={onClose}
      footer={
        <Button variant="primary" onPress={() => void save()}>
          {t('action.save')}
        </Button>
      }
    >
      <Checkbox label={t('timer.enable')} checked={enabled} onChange={setEnabled} />
      <fieldset ref={box} className="strength__row">
        <legend>{t('timer.duration')}</legend>
        <NumberField
          label={t('timer.minutes')}
          value={min}
          onChange={setMin}
          integer
          {...(refusedDuration ? { invalid: true, describedBy: errorId } : {})}
        />
        <NumberField
          label={t('timer.seconds')}
          value={sec}
          onChange={setSec}
          integer
          {...(refusedDuration ? { invalid: true, describedBy: errorId } : {})}
        />
      </fieldset>
      {error ? (
        <p id={errorId} className="field__error" role="alert">
          {error}
        </p>
      ) : null}
    </Dialog>
  );
}

/** SCR-025: C-ST-18 on the client's typed equipment, saved for next time (C-ST-19); the set is never changed. */
export function PlatesDialog(props: {
  ctx: StrengthContext;
  open: boolean;
  equipment: Equipment | null;
  initialTarget: { value: string; unit: LoadUnit | null };
  onSaved: (equipment: Equipment) => void;
  onClose: () => void;
}): ReactElement | null {
  const { ctx, open, equipment, initialTarget, onSaved, onClose } = props;
  const [initial] = useState(() => plateFormOf(equipment, initialTarget));
  const [unit, setUnit] = useState<LoadUnit | null>(initial.unit);
  const [bar, setBar] = useState(initial.bar);
  const [collars, setCollars] = useState(initial.collars);
  const [collarMass, setCollarMass] = useState(initial.collarMass);
  const [pairs, setPairs] = useState(initial.pairs);
  const [target, setTarget] = useState(initial.target);
  const [result, setResult] = useState<PlateResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [notSaved, setNotSaved] = useState(false);
  // The inputs as opened or last saved: anything else is unsaved input.
  const inputs = JSON.stringify([unit, bar, collars, collarMass, pairs, target]);
  const [kept, setKept] = useState(inputs);
  const watchRemoval = useFocusAfterRemoval();
  const pairList = useRef<HTMLFieldSetElement>(null);

  const suffix = unit ? { unitSuffix: unit } : {};
  const calculate = async () => {
    setResult(null);
    setNotSaved(false);
    const computed = calculatePlates({ unit, bar, collars, collarMass, pairs, target });
    if (!computed.ok) return setMessage(t(computed.error));
    const typed = computed.value.equipment;
    setMessage(null);
    setResult(computed.value.result);
    const saved = await sendOnce(ctx.accountId, 'saveEquipment', { rev: equipment?.revision ?? 0, typed }, (o) =>
      ctx.data.saveEquipment({ baseRevision: equipment?.revision ?? 0, equipment: typed }, o),
    );
    if (saved.ok) {
      setKept(inputs);
      onSaved(saved.value);
    } else setNotSaved(true);
  };

  // Several pairs share their labels and button text: each gets its ordinal.
  const pairName = (label: string, index: number): { accessibleName?: string } =>
    pairs.length > 1 ? { accessibleName: t('a11y.ordinalItem', { item: label, n: String(index + 1) }) } : {};

  return (
    <Dialog
      title={t('plates.title')}
      open={open}
      dirty={inputs !== kept}
      onClose={onClose}
      footer={
        <Button variant="primary" onPress={() => void calculate()}>
          {t('plates.calculate')}
        </Button>
      }
    >
      <ChoiceGroup
        legend={t('set.unit')}
        value={unit}
        options={unitOptions}
        onChange={setUnit}
        appearance="segmented"
      />
      <NumberField label={t('plates.bar')} value={bar} onChange={setBar} {...suffix} />
      <ChoiceGroup
        legend={t('plates.collars')}
        value={collars}
        options={[
          { value: 'yes', label: t('plates.collarsYes') },
          { value: 'no', label: t('plates.collarsNo') },
        ]}
        onChange={setCollars}
        appearance="segmented"
      />
      {collars === 'yes' ? (
        <NumberField label={t('plates.collarMass')} value={collarMass} onChange={setCollarMass} {...suffix} />
      ) : null}
      <fieldset ref={pairList}>
        <legend>{t('plates.pairs')}</legend>
        {pairs.map((pair, index) => (
          <div className="strength__row" key={index}>
            <NumberField
              label={t('plates.pairMass')}
              {...pairName(t('plates.pairMass'), index)}
              value={pair.mass}
              onChange={(v) => setPairs((all) => all.map((p, i) => (i === index ? { ...p, mass: v } : p)))}
              {...suffix}
            />
            <NumberField
              label={t('plates.pairCount')}
              {...pairName(t('plates.pairCount'), index)}
              value={pair.pairs}
              integer
              onChange={(v) => setPairs((all) => all.map((p, i) => (i === index ? { ...p, pairs: v } : p)))}
            />
            <Button
              variant="text"
              onPress={() => {
                // The rows are keyed by position: the last one leaves the page whichever pair is removed.
                const rows = pairList.current?.querySelectorAll('.strength__row') ?? [];
                watchRemoval(rows[rows.length - 1] ?? null, () => pairList.current?.querySelector('button') ?? null);
                setPairs((all) => all.filter((_, i) => i !== index));
              }}
              {...pairName(t('plates.removePair'), index)}
            >
              {t('plates.removePair')}
            </Button>
          </div>
        ))}
        <Button variant="secondary" onPress={() => setPairs((all) => [...all, { mass: '', pairs: '' }])}>
          {t('plates.addPair')}
        </Button>
      </fieldset>
      <NumberField label={t('plates.target')} value={target} onChange={setTarget} {...suffix} />
      <Problem text={message} />
      <div role="status">
        {result
          ? plateResultLines(result, unit).map((line) => (
              <p key={line} className="strength__result">
                {line}
              </p>
            ))
          : null}
        {result ? <p>{t('plates.notWritten')}</p> : null}
        {notSaved ? <p>{t('plates.inventoryNotSaved')}</p> : null}
      </div>
    </Dialog>
  );
}
