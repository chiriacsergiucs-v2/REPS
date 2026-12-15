// SCR-021 Active workout (F-008, F-018, F-019, F-048, F-051, F-056; screens.md). Every saved set is written to the
// device draft before it shows (T-082); the draft survives a relaunch (F-019) and is removed only after the server
// confirms the finish (ADR-010, D-426). An unconfirmed finish freezes the draft and offers Retry with the same
// operation id; discard is refused until an answer (UIAC-SCR021 unconfirmed state). A finish answered
// `unauthenticated` freezes the draft the same way and opens sign-in (SM-3 row 18, D-486). Offline finishing is not
// built: the draft stays (D-317).
import { useCallback, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { civilDateAt, parseCivilDate } from '../../../shared/time.ts';
import type { Uuid } from '../../../shared/ids.ts';
import type { Decimal } from '../../../shared/decimal.ts';
import {
  Button,
  ChoiceGroup,
  ConfirmDialog,
  Dialog,
  EmptyState,
  LoadingState,
  Icon,
  MenuButton,
  NumberField,
  SaveStatus,
  StatusTag,
  TextField,
  useToast,
} from '../../../ui-kit/index.ts';
import {
  addSet,
  deleteSet,
  editSet,
  exerciseOrder,
  formatCountdown,
  LOAD_UNITS,
  restCountdown,
  restoreSet,
  validateSet,
  type DraftSet,
  type Equipment,
  type Exercise,
  type LoadUnit,
  type Reminder,
  type RestTimer,
  type SetProblem,
  type WorkoutDraft,
} from '../model/index.ts';
import { ExercisePicker, PlatesDialog, ReminderDialog, RenameDialog, RestTimerDialog } from './dialogs.tsx';
import { useWakeLock } from './useWakeLock.ts';
import { inputText, newId, Problem, shortDate, setProblemText, setSummary, type StrengthContext } from './shared.tsx';
import './strength.css';

type FormValues = { load: string; unit: LoadUnit | null; reps: string };
const EMPTY: FormValues = { load: '', unit: null, reps: '' };
const unitOptions = LOAD_UNITS.map((u) => ({ value: u, label: u }));

function problemFor(problems: SetProblem[], field: SetProblem['field']): Record<string, string> {
  const found = problems.find((p) => p.field === field);
  return found ? { error: setProblemText(found) } : {};
}

/** CMP: the set form (load, unit, reps) shared by "save set" and "edit set". */
export function SetFields(props: {
  values: FormValues;
  problems: SetProblem[];
  onChange: (values: FormValues) => void;
  hint?: string;
  /** The third column of the first row (the plates button on the set form). */
  extra?: ReactNode;
}): ReactElement {
  const { values, problems, onChange, hint, extra } = props;
  return (
    <div className={extra ? 'strength__setgrid' : 'strength__setgrid strength__setgrid--plain'}>
      <NumberField
        label={t('set.load')}
        value={values.load}
        onChange={(load) => onChange({ ...values, load })}
        {...(hint ? { hint } : {})}
        {...problemFor(problems, 'loadValue')}
      />
      <ChoiceGroup
        legend={t('set.unit')}
        value={values.unit}
        options={unitOptions}
        onChange={(unit) => onChange({ ...values, unit })}
        appearance="segmented"
        {...problemFor(problems, 'loadUnit')}
      />
      {extra ? <div className="strength__setgrid-extra">{extra}</div> : null}
      <NumberField
        label={t('set.reps')}
        value={values.reps}
        integer
        onChange={(reps) => onChange({ ...values, reps })}
        {...problemFor(problems, 'reps')}
      />
    </div>
  );
}

const toForm = (s: { loadValue: Decimal; loadUnit: LoadUnit; reps: number }): FormValues => ({
  load: inputText(s.loadValue),
  unit: s.loadUnit,
  reps: String(s.reps),
});

export function ActiveWorkoutScreen({ ctx }: { ctx: StrengthContext }): ReactElement {
  const { data, accountId, nav, now, features } = ctx;
  const toast = useToast();
  const [draft, setDraft] = useState<WorkoutDraft | null | 'loading' | 'unreadable'>('loading');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [timers, setTimers] = useState<RestTimer[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [current, setCurrent] = useState<{ id: Uuid; name: string } | null>(null);
  const [form, setForm] = useState<FormValues>(EMPTY);
  const [prefillHint, setPrefillHint] = useState<string | null>(null);
  const [problems, setProblems] = useState<SetProblem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<
    | { kind: 'picker' }
    | { kind: 'plates' }
    | { kind: 'discard' }
    | { kind: 'edit'; set: DraftSet; values: FormValues; problems: SetProblem[] }
    | { kind: 'timer' | 'reminder' | 'rename'; exercise: Exercise }
    | null
  >(null);
  const [tick, setTick] = useState(() => now());
  const [resumed, setResumed] = useState(false);

  useEffect(() => {
    let live = true;
    void data.loadDraft(accountId).then((found) => {
      if (!live) return;
      if (!found.ok) return setDraft('unreadable');
      setDraft(found.value);
      // UI-D23: a recovered draft with saved sets says so once (UIAC-SCR021-04).
      setResumed(found.value !== null && found.value.status === 'in_progress' && found.value.sets.length > 0);
      if (found.value === null) nav.go(nav.workouts, { replace: true });
    });
    void data.listExercises().then((r) => live && r.ok && setExercises(r.value));
    if (features.restTimer) void data.restTimers().then((r) => live && r.ok && setTimers(r.value));
    if (features.reminder) void data.reminders().then((r) => live && r.ok && setReminders(r.value));
    if (features.plates) void data.equipment().then((r) => live && r.ok && setEquipment(r.value));
    return () => {
      live = false;
    };
  }, [data, accountId, nav, features]);

  const run = draft !== null && typeof draft === 'object' ? draft.restTimerRun : null;
  useEffect(() => {
    if (!run) return;
    const id = window.setInterval(() => setTick(now()), 1000);
    return () => window.clearInterval(id);
  }, [run, now]);
  // AC-F048-05: the screen stays awake only while the countdown is running, not after it has ended.
  useWakeLock(
    run !== null && !restCountdown({ startedAt: run.startedAt, durationSeconds: run.durationSeconds, now: tick }).done,
  );

  const persist = useCallback(
    async (next: WorkoutDraft): Promise<boolean> => {
      const stored = await data.saveDraft(next);
      if (!stored.ok) {
        setMessage(t('active.storageFailed'));
        return false;
      }
      setDraft(next);
      return true;
    },
    [data],
  );

  const choose = async (exercise: Exercise, active: WorkoutDraft) => {
    setDialog(null);
    setCurrent({ id: exercise.id, name: exercise.name });
    setProblems([]);
    const prefill = await data.resumePrefill(exercise.id, active);
    if (!prefill) {
      setForm(EMPTY);
      setPrefillHint(null);
      return;
    }
    setForm(toForm(prefill));
    setPrefillHint(
      prefill.from.kind === 'previous_session'
        ? t('active.prefillFrom', { date: shortDate(prefill.from.sessionDate, civilDateAt(now(), ctx.zone)) })
        : null,
    );
  };

  if (draft === 'loading') {
    return (
      <section className="strength">
        <h1 tabIndex={-1} className="screen__title">
          {t('active.title')}
        </h1>
        <div className="card strength__block">
          <LoadingState rows={2} variant="title" />
        </div>
        <div className="card strength__block">
          <LoadingState rows={3} />
        </div>
      </section>
    );
  }
  if (draft === 'unreadable') {
    return (
      <section className="strength">
        <h1 tabIndex={-1} className="screen__title">
          {t('active.title')}
        </h1>
        <EmptyState text={t('workouts.draftUnreadable')} />
      </section>
    );
  }
  if (draft === null) return <LoadingState rows={1} />;
  const active = draft;
  const frozen = active.status === 'unconfirmed';

  const saveSet = async () => {
    if (!current) return;
    const valid = validateSet(form);
    if (!valid.ok) return setProblems(valid.error);
    setProblems([]);
    const timer = timers.find((x) => x.exerciseId === current.id);
    const savedAt = now();
    let next = addSet(active, {
      ...valid.value,
      id: newId(),
      exerciseId: current.id,
      exerciseName: current.name,
      savedAt,
    });
    if (features.restTimer && timer?.enabled && timer.durationSeconds) {
      next = {
        ...next,
        restTimerRun: { exerciseId: current.id, startedAt: savedAt, durationSeconds: timer.durationSeconds },
      };
    }
    if (!(await persist(next))) return;
    setMessage(null);
    setPrefillHint(null);
    toast.show({
      text: t('active.setSavedAnnounce', { n: String(next.sets.length), summary: setSummary(valid.value) }),
      tone: 'ok',
    });
  };

  const removeSet = async (set: DraftSet) => {
    if (!(await persist(deleteSet(active, set.id)))) return;
    toast.show({
      text: t('active.setDeleted'),
      tone: 'info',
      action: {
        label: t('action.undoDelete'),
        onPress: () =>
          void data.loadDraft(accountId).then((found) => {
            if (found.ok && found.value) void persist(restoreSet(found.value, set));
          }),
      },
    });
  };

  const finish = async () => {
    if (active.sets.length === 0) return setMessage(t('active.finishNeedsSet'));
    setBusy(true);
    const outcome = await data.finishDraft(active, { now: now(), online: ctx.online });
    setBusy(false);
    switch (outcome.kind) {
      case 'finished':
        toast.show({ text: t('active.finished'), tone: 'ok' }, { afterNavigation: true });
        return nav.go(nav.session(outcome.sessionId), { replace: true });
      case 'already_confirmed':
        toast.show({ text: t('active.alreadySaved'), tone: 'info' }, { afterNavigation: true });
        return nav.go(nav.session(outcome.sessionId), { replace: true });
      case 'offline':
        return setMessage(t('active.offlineFinish'));
      case 'unconfirmed':
        setDraft(outcome.draft);
        return setMessage(t('active.unconfirmed'));
      case 'unauthenticated':
        setDraft(outcome.draft);
        return ctx.sessionEnded();
      case 'rejected':
        setDraft(outcome.draft);
        return setMessage(t(outcome.error.kind === 'consent_required' ? 'consent.required' : 'active.rejected'));
      case 'storage_unavailable':
        return setMessage(t('active.storageFailed'));
    }
  };

  const discard = async () => {
    setDialog(null);
    const done = await data.discardDraft(active);
    if (!done.ok)
      return setMessage(
        done.error.kind === 'unconfirmed' ? t('active.unconfirmedNoDiscard') : t('active.storageFailed'),
      );
    nav.go(nav.workouts, { replace: true });
  };

  const changeDate = async (raw: string) => {
    const parsed = parseCivilDate(raw);
    if (parsed.ok) await persist({ ...active, sessionDate: parsed.value });
  };

  const countdown = run
    ? restCountdown({ startedAt: run.startedAt, durationSeconds: run.durationSeconds, now: tick })
    : null;
  const exerciseOf = (id: Uuid, name: string): Exercise =>
    exercises.find((e) => e.id === id) ?? { id, name, revision: 1 };

  return (
    <section className="strength">
      <h1 tabIndex={-1} className="screen__title">
        {t('active.title')}
      </h1>
      {frozen ? (
        <div className="strength__banner strength__banner--warn">
          <StatusTag tone="warn" text={t('workouts.unconfirmedCard')} />
          <p role="status">{t('active.unconfirmedReadOnly')}</p>
        </div>
      ) : null}
      {resumed ? (
        <div className="strength__banner">
          <p role="status">{t('active.resumed')}</p>
        </div>
      ) : null}
      <TextField
        label={t('active.date')}
        type="date"
        value={active.sessionDate}
        readOnly={frozen}
        onChange={(v) => void changeDate(v)}
      />
      {frozen ? null : <SaveStatus state={{ kind: 'savedOnDevice' }} />}

      {countdown && run ? (
        <div className="strength__timer" role="timer" aria-live="off">
          {/* The end is read once by the status region below (T-193, A-09); the ticking text is never announced. */}
          <p className="key-number num strength__countdown" aria-hidden={countdown.done || undefined}>
            {countdown.done
              ? t('timer.done')
              : t('timer.running', { time: formatCountdown(countdown.remainingSeconds) })}
          </p>
          <Button variant="secondary" onPress={() => void persist({ ...active, restTimerRun: null })}>
            {t('timer.stop')}
          </Button>
        </div>
      ) : null}
      {/* Mounted before the countdown ends so the polite announcement of "Pauza s-a încheiat" is not missed. */}
      <p className="visually-hidden" role="status">
        {countdown?.done && run ? t('timer.done') : ''}
      </p>

      {exerciseOrder(active).map(({ exerciseId, exerciseName }) => {
        const exercise = exerciseOf(exerciseId, exerciseName);
        const reminder = reminders.find((r) => r.exerciseId === exerciseId && r.deletedAt === null);
        const items = [
          ...(features.restTimer
            ? [{ label: t('exercise.restTimer'), onSelect: () => setDialog({ kind: 'timer', exercise }) }]
            : []),
          ...(features.reminder
            ? [{ label: t('exercise.reminder'), onSelect: () => setDialog({ kind: 'reminder', exercise }) }]
            : []),
          ...(features.rename
            ? [{ label: t('exercise.rename'), onSelect: () => setDialog({ kind: 'rename', exercise }) }]
            : []),
        ];
        const headId = 'ex-' + exerciseId;
        return (
          <section key={exerciseId} className="card strength__block" aria-labelledby={headId}>
            <div className="strength__block-head">
              <h2 id={headId}>{exercise.name}</h2>
              {items.length > 0 && !frozen ? (
                <MenuButton label={t('exercise.menu', { exercise: exercise.name })} items={items} />
              ) : null}
            </div>
            {reminder ? (
              <div className="strength__cue">
                <Icon name="lock" />
                <div>
                  <p>{t('reminder.cue', { text: reminder.body })}</p>
                  <p className="strength__cue-note">{t('reminder.private')}</p>
                </div>
              </div>
            ) : null}
            <ol className="strength__sets">
              {active.sets
                .filter((s) => s.exerciseId === exerciseId)
                .map((s) => (
                  <li key={s.id} className="strength__set">
                    <span className="num">{setSummary(s)}</span>
                    {frozen ? null : (
                      <MenuButton
                        label={t('set.menu', { n: String(active.sets.indexOf(s) + 1) })}
                        items={[
                          {
                            label: t('active.editSet'),
                            onSelect: () => setDialog({ kind: 'edit', set: s, values: toForm(s), problems: [] }),
                          },
                          { label: t('active.deleteSet'), onSelect: () => void removeSet(s), tone: 'danger' },
                        ]}
                      />
                    )}
                  </li>
                ))}
            </ol>
            {!frozen && current?.id !== exerciseId ? (
              <Button variant="secondary" onPress={() => void choose(exercise, active)}>
                {t('active.addSet')}
              </Button>
            ) : null}
          </section>
        );
      })}

      {!frozen && current ? (
        <section className="card strength__form" aria-label={t('active.setForm', { exercise: current.name })}>
          <h2>{current.name}</h2>
          <SetFields
            values={form}
            problems={problems}
            onChange={setForm}
            {...(prefillHint ? { hint: prefillHint } : {})}
            {...(features.plates
              ? {
                  extra: (
                    <Button variant="secondary" onPress={() => setDialog({ kind: 'plates' })}>
                      {t('active.plates')}
                    </Button>
                  ),
                }
              : {})}
          />
          <div className="strength__actions strength__actions--save">
            <Button variant="primary" onPress={() => void saveSet()}>
              {t('active.saveSet')}
            </Button>
          </div>
        </section>
      ) : null}

      {!frozen ? (
        <Button variant="secondary" icon="plus" onPress={() => setDialog({ kind: 'picker' })}>
          {t('active.addExercise')}
        </Button>
      ) : null}

      <Problem text={message} />

      <div className="strength__footer">
        <Button
          variant="primary"
          busy={busy}
          onPress={() => void finish()}
          {...(active.sets.length === 0 ? { blockedReason: t('active.finishNeedsSet') } : {})}
        >
          {frozen ? t('action.retry') : t('active.finish')}
        </Button>
        {frozen ? null : (
          <Button variant="text" onPress={() => setDialog({ kind: 'discard' })}>
            {t('active.discard')}
          </Button>
        )}
      </div>

      <ExercisePicker
        ctx={ctx}
        open={dialog?.kind === 'picker'}
        exercises={exercises}
        onPick={(exercise) => void choose(exercise, active)}
        onCreated={(exercise) => {
          setExercises((all) => (all.some((e) => e.id === exercise.id) ? all : [...all, exercise]));
          void choose(exercise, active);
        }}
        onClose={() => setDialog(null)}
      />
      {dialog?.kind === 'plates' ? (
        <PlatesDialog
          ctx={ctx}
          open
          equipment={equipment}
          initialTarget={{ value: form.load, unit: form.unit }}
          onSaved={setEquipment}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'timer' ? (
        <RestTimerDialog
          ctx={ctx}
          exercise={dialog.exercise}
          timer={timers.find((x) => x.exerciseId === dialog.exercise.id) ?? null}
          onChanged={(timer) => setTimers((all) => [...all.filter((x) => x.exerciseId !== timer.exerciseId), timer])}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'reminder' ? (
        <ReminderDialog
          ctx={ctx}
          exercise={dialog.exercise}
          reminder={reminders.find((r) => r.exerciseId === dialog.exercise.id) ?? null}
          onChanged={(reminder) =>
            setReminders((all) => [...all.filter((r) => r.exerciseId !== reminder.exerciseId), reminder])
          }
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'rename' ? (
        <RenameDialog
          ctx={ctx}
          exercise={dialog.exercise}
          onRenamed={(renamed) => {
            setExercises((all) => all.map((e) => (e.id === renamed.id ? renamed : e)));
            void persist({
              ...active,
              sets: active.sets.map((s) => (s.exerciseId === renamed.id ? { ...s, exerciseName: renamed.name } : s)),
            });
            if (current?.id === renamed.id) setCurrent({ id: renamed.id, name: renamed.name });
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {dialog?.kind === 'edit' ? (
        <Dialog
          title={t('active.editSet')}
          open
          onClose={() => setDialog(null)}
          footer={
            <Button
              variant="primary"
              onPress={() => {
                const valid = validateSet(dialog.values);
                if (!valid.ok) return setDialog({ ...dialog, problems: valid.error });
                void persist(editSet(active, dialog.set.id, valid.value)).then((saved) => saved && setDialog(null));
              }}
            >
              {t('action.saveChanges')}
            </Button>
          }
        >
          <SetFields
            values={dialog.values}
            problems={dialog.problems}
            onChange={(values) => setDialog({ ...dialog, values })}
          />
        </Dialog>
      ) : null}
      <ConfirmDialog
        open={dialog?.kind === 'discard'}
        title={t('active.discard')}
        body={t('active.discardConfirm')}
        confirmLabel={t('active.discard')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => void discard()}
        onCancel={() => setDialog(null)}
      />
    </section>
  );
}
