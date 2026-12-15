// The strength dialogs: SCR-024 ExercisePicker, SCR-025 Plates, SCR-026 RestTimer, SCR-027 Reminder, SCR-028 Rename and
// SCR-029 ResumeOrDiscard (screens.md). Each one writes through one command with a fresh operation id; errors are
// shown in place and never thrown (QG-15). No default bar mass, plate set or rest duration is offered (D-328, D-331).
import { useState, type ReactElement } from 'react';
import { formatDecimal, t } from '../../../platform/i18n/index.ts';
import { newOperationId } from '../../../platform/commands/index.ts';
import { parseDecimalRo, type Decimal } from '../../../shared/decimal.ts';
import { Button, Checkbox, ChoiceGroup, Dialog, NumberField, TextField, useToast } from '../../../ui-kit/index.ts';
import {
  computePlateBreakdown,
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
} from '../model/index.ts';
import { commandText, inputText, Problem, type StrengthContext } from './shared.tsx';

const unitOptions = LOAD_UNITS.map((u) => ({ value: u, label: u }));
const opts = (ctx: StrengthContext) => ({ operationId: newOperationId(), accountId: ctx.accountId });

/** SCR-024: search the client's exercises or create one by name (C-ST-02; online only, F-007 E2). */
export function ExercisePicker(props: {
  ctx: StrengthContext;
  open: boolean;
  exercises: ReadonlyArray<Exercise>;
  onPick: (exercise: Exercise) => void;
  onCreated: (exercise: Exercise) => void;
  onClose: () => void;
}): ReactElement | null {
  const { ctx, open, exercises, onPick, onCreated, onClose } = props;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = searchExerciseList(text, exercises);
  const same = findSameName(text, exercises);
  const typed = validateExerciseName(text);

  const create = async () => {
    if (!typed.ok) return;
    setBusy(true);
    const created = await ctx.data.createExercise(typed.value, opts(ctx));
    setBusy(false);
    if (!created.ok) return setError(commandText(created.error));
    onCreated(created.value.exercise);
  };

  return (
    <Dialog title={t('picker.title')} open={open} onClose={onClose}>
      <TextField label={t('picker.search')} value={text} onChange={(v) => (setText(v), setError(null))} />
      {exercises.length === 0 && text.trim() === '' ? <p>{t('picker.empty')}</p> : null}
      {matches.length > 0 ? (
        <ul className="strength__options" role="listbox" aria-label={t('picker.title')}>
          {matches.map((exercise) => (
            <li key={exercise.id} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected="false"
                className="strength__option"
                onClick={() => onPick(exercise)}
              >
                {exercise.name}
              </button>
            </li>
          ))}
        </ul>
      ) : text.trim() !== '' ? (
        <p>{t('picker.noMatch')}</p>
      ) : null}
      {same ? (
        <p>{t('picker.exists', { name: same.name })}</p>
      ) : typed.ok ? (
        ctx.online ? (
          <Button variant="primary" icon="plus" busy={busy} onPress={() => void create()}>
            {t('picker.create', { name: typed.value })}
          </Button>
        ) : (
          <p role="status">{t('picker.offlineCreate')}</p>
        )
      ) : null}
      <Problem text={error} />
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
  if (!exercise) return null;

  const save = async () => {
    const typed = validateExerciseName(text);
    if (!typed.ok) return setError(t('exercise.nameRequired'));
    setBusy(true);
    const done = await ctx.data.renameExercise(
      { exerciseId: exercise.id, baseRevision: exercise.revision, name: typed.value },
      opts(ctx),
    );
    setBusy(false);
    if (done.ok) return onRenamed(done.value);
    const e = done.error;
    if (e.kind === 'invalid' && e.code === 'name_taken') return setError(t('rename.duplicate'));
    setError(commandText(e));
  };

  return (
    <Dialog
      title={t('rename.title')}
      open
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            {t('action.cancel')}
          </Button>
          <Button variant="primary" busy={busy} onPress={() => void save()}>
            {t('action.save')}
          </Button>
        </>
      }
    >
      <TextField
        label={t('rename.label')}
        value={text}
        onChange={setText}
        hint={t('rename.history')}
        {...(error ? { error } : {})}
      />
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
  if (!exercise) return null;

  const save = async () => {
    if (text.trim() === '') return; // UIAC-SCR027-02: nothing is sent
    const done = await ctx.data.saveReminder(
      { exerciseId: exercise.id, baseRevision: reminder?.revision ?? 0, body: text },
      opts(ctx),
    );
    if (!done.ok) return setError(commandText(done.error));
    onChanged(done.value);
    onClose();
  };
  const remove = async () => {
    if (!live) return;
    const done = await ctx.data.setReminderDeleted(
      { exerciseId: exercise.id, baseRevision: live.revision, deleted: true },
      opts(ctx),
    );
    if (!done.ok) return setError(commandText(done.error));
    onChanged(done.value);
    onClose();
    const removed = done.value;
    toast.show({
      text: t('reminder.removed'),
      tone: 'info',
      action: {
        label: t('action.undoDelete'),
        onPress: () =>
          void ctx.data
            .setReminderDeleted({ exerciseId: exercise.id, baseRevision: removed.revision, deleted: false }, opts(ctx))
            .then((back) => back.ok && onChanged(back.value)),
      },
    });
  };

  return (
    <Dialog
      title={t('reminder.title', { exercise: exercise.name })}
      open
      onClose={onClose}
      footer={
        <>
          {live ? (
            <Button variant="danger" onPress={() => void remove()}>
              {t('reminder.remove')}
            </Button>
          ) : null}
          <Button variant="secondary" onPress={onClose}>
            {t('action.cancel')}
          </Button>
          <Button variant="primary" onPress={() => void save()}>
            {t('action.save')}
          </Button>
        </>
      }
    >
      <p>{t('reminder.private')}</p>
      <TextField label={t('reminder.text')} value={text} onChange={setText} multiline {...(error ? { error } : {})} />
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
  if (!exercise) return null;

  const save = async () => {
    let duration: number | null = timer?.durationSeconds ?? null;
    if (enabled || min.trim() !== '' || sec.trim() !== '') {
      const valid = validateDuration(min, sec);
      if (!valid.ok) return setError(t('timer.durationInvalid'));
      duration = valid.value;
    }
    const done = await ctx.data.setRestTimer(
      { exerciseId: exercise.id, baseRevision: timer?.revision ?? 0, enabled, durationSeconds: duration },
      opts(ctx),
    );
    if (!done.ok) return setError(commandText(done.error));
    onChanged(done.value);
    onClose();
  };

  return (
    <Dialog
      title={t('timer.title', { exercise: exercise.name })}
      open
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onPress={onClose}>
            {t('action.cancel')}
          </Button>
          <Button variant="primary" onPress={() => void save()}>
            {t('action.save')}
          </Button>
        </>
      }
    >
      <Checkbox label={t('timer.enable')} checked={enabled} onChange={setEnabled} />
      <fieldset className="strength__row strength__fieldset">
        <legend>{t('timer.duration')}</legend>
        <NumberField label={t('timer.minutes')} value={min} onChange={setMin} integer />
        <NumberField label={t('timer.seconds')} value={sec} onChange={setSec} integer />
      </fieldset>
      <Problem text={error} />
    </Dialog>
  );
}

type PairDraft = { mass: string; pairs: string };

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
  const [unit, setUnit] = useState<LoadUnit | null>(equipment?.unit ?? initialTarget.unit);
  const [bar, setBar] = useState(equipment ? inputText(equipment.barMass) : '');
  const [collars, setCollars] = useState<'yes' | 'no' | null>(
    equipment ? (equipment.collarsCounted ? 'yes' : 'no') : null,
  );
  const [collarMass, setCollarMass] = useState(equipment?.collarMass ? inputText(equipment.collarMass) : '');
  const [pairs, setPairs] = useState<PairDraft[]>(
    equipment?.platePairs.map((p) => ({ mass: inputText(p.mass), pairs: String(p.pairs) })) ?? [],
  );
  const [target, setTarget] = useState(initialTarget.value);
  const [result, setResult] = useState<PlateResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [notSaved, setNotSaved] = useState(false);

  const suffix = unit ? { unitSuffix: unit } : {};
  const read = (raw: string): Decimal | null => {
    const parsed = parseDecimalRo(raw);
    return parsed.ok ? parsed.value : null;
  };

  const calculate = async () => {
    setResult(null);
    setNotSaved(false);
    const barMass = read(bar);
    if (!unit || !barMass) return setMessage(t('plates.barRequired'));
    const collarValue = collars === 'yes' ? read(collarMass) : null;
    if (collars === 'yes' && !collarValue) return setMessage(t('form.number'));
    const platePairs = pairs.map((p) => ({ mass: read(p.mass), pairs: Number(p.pairs) }));
    if (platePairs.length === 0) return setMessage(t('plates.noPairs'));
    if (platePairs.some((p) => !p.mass || !Number.isSafeInteger(p.pairs) || p.pairs < 1)) {
      return setMessage(t('form.number'));
    }
    const targetValue = read(target);
    if (!targetValue) return setMessage(t('form.number'));
    const typed = {
      unit,
      barMass,
      collarsCounted: collars === 'yes',
      collarMass: collarValue,
      platePairs: platePairs.map((p) => ({ mass: p.mass as Decimal, pairs: p.pairs })),
    };
    const computed = computePlateBreakdown({ target: targetValue, targetUnit: unit, equipment: typed });
    if (!computed.ok) {
      return setMessage(computed.error.code === 'mixed_units' ? t('plates.mixedUnits') : t('form.number'));
    }
    setMessage(null);
    setResult(computed.value);
    const saved = await ctx.data.saveEquipment({ baseRevision: equipment?.revision ?? 0, equipment: typed }, opts(ctx));
    if (saved.ok) onSaved(saved.value);
    else setNotSaved(true);
  };

  /** One line per fact: "5 kg pe fiecare parte"; "Nu se poate forma" then "Cele mai apropiate: …" (UIAC-SCR025-01/02). */
  const resultLines = (r: PlateResult): string[] => {
    const q = (d: Decimal) => [formatDecimal(d), unit ?? ''].join(' ').trim();
    switch (r.kind) {
      case 'plates':
        return [
          t('plates.result', {
            plates: r.perSide.map((p) => (p.count === 1 ? q(p.mass) : [p.count, '×', q(p.mass)].join(' '))).join(' + '),
          }),
        ];
      case 'bar_only':
        return [t('plates.barOnly')];
      case 'below_bar':
        return [t('plates.belowBar')];
      case 'cannot_be_assembled':
        return [
          t('plates.infeasible'),
          r.below && r.above
            ? t('plates.nearest', { below: q(r.below), above: q(r.above) })
            : r.below
              ? t('plates.nearestBelow', { below: q(r.below) })
              : r.above
                ? t('plates.nearestAbove', { above: q(r.above) })
                : '',
        ].filter(Boolean);
    }
  };

  return (
    <Dialog
      title={t('plates.title')}
      open={open}
      onClose={onClose}
      footer={
        <Button variant="primary" onPress={() => void calculate()}>
          {t('plates.calculate')}
        </Button>
      }
    >
      <NumberField label={t('plates.target')} value={target} onChange={setTarget} {...suffix} />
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
      <fieldset className="strength__fieldset">
        <legend>{t('plates.pairs')}</legend>
        {pairs.map((pair, index) => (
          <div
            className="strength__row"
            key={index}
            role="group"
            aria-label={t('plates.pairN', { n: String(index + 1) })}
          >
            <NumberField
              label={t('plates.pairMass')}
              value={pair.mass}
              onChange={(v) => setPairs((all) => all.map((p, i) => (i === index ? { ...p, mass: v } : p)))}
              {...suffix}
            />
            <NumberField
              label={t('plates.pairCount')}
              value={pair.pairs}
              integer
              onChange={(v) => setPairs((all) => all.map((p, i) => (i === index ? { ...p, pairs: v } : p)))}
            />
            <Button variant="text" onPress={() => setPairs((all) => all.filter((_, i) => i !== index))}>
              {t('plates.removePair')}
            </Button>
          </div>
        ))}
        <Button variant="secondary" onPress={() => setPairs((all) => [...all, { mass: '', pairs: '' }])}>
          {t('plates.addPair')}
        </Button>
      </fieldset>
      <Problem text={message} />
      <div role="status">
        {result
          ? resultLines(result).map((line) => (
              <p key={line} className="strength__result key-number num">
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

/** SCR-029: a draft already exists (C-ST-04 session_active, D-315). */
export function ResumeOrDiscardDialog(props: {
  open: boolean;
  unconfirmed: boolean;
  onContinue: () => void;
  onDiscard: () => void;
  onClose: () => void;
}): ReactElement | null {
  const { open, unconfirmed, onContinue, onDiscard, onClose } = props;
  return (
    <Dialog
      title={t('resume.title')}
      open={open}
      onClose={onClose}
      role="alertdialog"
      hideClose
      footer={
        <>
          <Button variant="primary" onPress={onContinue}>
            {t('journal.resumeWorkout')}
          </Button>
          <Button
            variant="danger"
            onPress={onDiscard}
            {...(unconfirmed ? { blockedReason: t('active.unconfirmedNoDiscard') } : {})}
          >
            {t('active.discard')}
          </Button>
        </>
      }
    >
      <p>{t('resume.body')}</p>
    </Dialog>
  );
}
