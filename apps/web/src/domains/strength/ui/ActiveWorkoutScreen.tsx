// SCR-021 Active workout (F-008, F-018, F-019, F-048, F-051, F-056; screens.md). Every saved set is written to the
// device draft before it shows (T-082); the draft survives a relaunch (F-019) and is removed only after the server
// confirms the finish (ADR-010, D-426). An unconfirmed finish freezes the draft and offers Retry with the same
// operation id; discard is refused until an answer (UIAC-SCR021 unconfirmed state). A finish answered
// `unauthenticated` freezes the draft the same way and opens sign-in (SM-3 row 18, D-486). Offline finishing is not
// built: the draft stays (D-317).
import { useCallback, useEffect, useRef, useState, type ReactElement, type ComponentType } from 'react';
import { formatDecimal, t } from '@reps/i18n';
import { repsRange, toForm, type FormValues } from '@reps/app-core/strength';
import { tAuditW3 } from '@reps/i18n/audit-w3';
import { civilDateAt, parseCivilDate } from '@reps/shared/time';
import { ok } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';
import {
  afterDialogClosed,
  Button,
  ChoiceGroup,
  ConfirmDialog,
  Dialog,
  EmptyState,
  LoadingState,
  MenuButton,
  NumberField,
  StatusTag,
  TextField,
  useToast,
  useDocumentTitle,
  focusFirstInvalid,
  useFocusAfterRemoval,
  Icon,
  HeroImage,
} from '../../../ui-kit/index.ts';
import {
  addSet,
  deleteSet,
  editSet,
  exercisePlan,
  formatCountdown,
  LOAD_UNITS,
  assignGroup,
  restoreSet,
  setEffort,
  setWarmup,
  validateSet,
  type DraftSet,
  type Equipment,
  type Exercise,
  type Reminder,
  type RestTimer,
  type SetProblem,
  type WorkoutDraft,
} from '@reps/domain-strength/model';
import type { PreviousSetValues } from '@reps/domain-strength';
import { ExercisePicker, PlatesDialog, ReminderDialog, RenameDialog, RestTimerDialog } from './dialogs.tsx';
import { Elapsed } from './Elapsed.tsx';
import { RestTimerCountdown } from './RestTimerCountdown.tsx';
import { prepareRestEndSound } from './useRestEndSignal.ts';
import type { EffortParts } from './effort.tsx';
import type { FinishStatusParts } from './finish-status.tsx';
import type { RoutineKeepParts } from './routine-keep.tsx';
import type { KeepOffer } from '@reps/app-core/routine-keep';
import type { CatalogProps } from './catalog.tsx';
import type { PlaceParts } from './places.tsx';
import type { PreviousSetParts } from './previous-set.tsx';
import {
  newId,
  Problem,
  SetActions,
  shortDate,
  setProblemText,
  setSummary,
  type StrengthContext,
  type SupersetParts,
  type WarmupParts,
} from './shared.tsx';
import { stepTyped } from '@reps/app-core/strength';
import './strength.css';

const EMPTY: FormValues = { load: '', unit: null, reps: '' };
const unitOptions = LOAD_UNITS.map((u) => ({ value: u, label: u }));

function problemFor(problems: SetProblem[], field: SetProblem['field']): Record<string, string> {
  const found = problems.find((p) => p.field === field);
  return found ? { error: setProblemText(found) } : {};
}

const draftQueues = new Map<string, Promise<unknown>>();

/**
 * Runs one read or write of the account's draft at a time: in order in this tab, and under the browser lock against the
 * other tabs and windows; a browser without locks keeps only the order in this tab.
 */
function withDraftLock<T>(accountId: string, work: () => Promise<T>): Promise<T> {
  const locked = (): Promise<T> =>
    typeof navigator === 'undefined' || !navigator.locks
      ? work()
      : (navigator.locks.request(`reps-draft-${accountId}`, work) as Promise<T>);
  const done = (draftQueues.get(accountId) ?? Promise.resolve()).then(locked);
  draftQueues.set(
    accountId,
    done.catch(() => undefined),
  );
  return done;
}

/** CMP: the set form (load, unit, reps) shared by "save set" and "edit set". */
export function SetFields(props: {
  values: FormValues;
  problems: SetProblem[];
  onChange: (values: FormValues) => void;
  hint?: string;
  /** The logger's ± buttons (ADR-062); the edit dialog has none. */
  steppers?: boolean;
}): ReactElement {
  const { values, problems, onChange, hint, steppers = false } = props;
  const step = (field: 'load' | 'reps', amount: number, direction: 1 | -1, label: 'less' | 'more') =>
    steppers ? (
      <Button
        variant="secondary"
        accessibleName={t(`set.${field}.${label}`)}
        onPress={() => onChange({ ...values, [field]: stepTyped(values[field], amount, direction) })}
      >
        <Icon name={direction > 0 ? 'plus' : 'minus'} />
      </Button>
    ) : null;
  const box = useRef<HTMLDivElement>(null);
  // A refused save brings a new list of problems: the first invalid field takes focus.
  useEffect(() => {
    if (problems.length > 0) focusFirstInvalid(box.current);
  }, [problems]);
  return (
    <div ref={box} className="strength__row">
      <div className={steppers ? 'strength__step' : undefined}>
        {step('load', 2.5, -1, 'less')}
        <NumberField
          label={t('set.load')}
          value={values.load}
          onChange={(load) => onChange({ ...values, load })}
          {...(hint ? { hint } : {})}
          {...problemFor(problems, 'loadValue')}
        />
        {step('load', 2.5, 1, 'more')}
      </div>
      <ChoiceGroup
        legend={t('set.unit')}
        value={values.unit}
        options={unitOptions}
        onChange={(unit) => onChange({ ...values, unit })}
        appearance="segmented"
        {...problemFor(problems, 'loadUnit')}
      />
      <div className={steppers ? 'strength__step' : undefined}>
        {step('reps', 1, -1, 'less')}
        <NumberField
          label={t('set.reps')}
          value={values.reps}
          integer
          onChange={(reps) => onChange({ ...values, reps })}
          {...problemFor(problems, 'reps')}
        />
        {step('reps', 1, 1, 'more')}
      </div>
    </div>
  );
}

export function ActiveWorkoutScreen({
  ctx,
  superset,
  warmup,
  effort,
  finishStatus,
  routineKeep,
  previousSet,
  places,
  Catalog,
}: {
  ctx: StrengthContext;
  /** F-046 parts, passed only by a build that enables it (T-201). */
  superset?: SupersetParts | undefined;
  /** F-049 parts, passed only by a build that enables it (T-201). */
  warmup?: WarmupParts | undefined;
  /** F-050 effort control (Task 243), passed only by a build that enables it (T-201). */
  effort?: EffortParts | undefined;
  /** F-059 confirmation state (Task 247), passed only by a build that enables it (T-201). */
  finishStatus?: FinishStatusParts | undefined;
  /** F-058 question about the routine (Task 340), passed only by a build that enables it (T-201). */
  routineKeep?: RoutineKeepParts | undefined;
  /** F-057 label (Task 201), passed only by a build that enables it (T-201). */
  previousSet?: PreviousSetParts | undefined;
  /** F-052 place choice of the picker (Task 294), passed only by a build that enables it (T-201). */
  places?: PlaceParts | undefined;
  Catalog?: ComponentType<CatalogProps> | undefined;
}): ReactElement {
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
  // A prefill answers late: it fills the form only for the latest choice, and only while nothing was typed.
  const chooseSeq = useRef(0);
  // One set save at a time: a double press would add the set twice.
  const savingSet = useRef(false);
  const formTouched = useRef(false);
  const [problems, setProblems] = useState<SetProblem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  // What a finish answered: shown under the header, next to the button that was pressed.
  const [finishProblem, setFinishProblem] = useState<string | null>(null);
  // Task 246: the last finish answer that leaves the draft on the device, shown as its own tag (D-317, ADR-010, ADR-024).
  const [finishState, setFinishState] = useState<'offline' | 'draft_kept' | null>(null);
  const [busy, setBusy] = useState(false);
  // The server has the finished workout and the screen stays only for the question about the routine.
  const [confirmed, setConfirmed] = useState(false);
  // The person may leave while the routine is read for that question: then nothing moves the screen they are on.
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [keep, setKeep] = useState<{ offer: KeepOffer; leave: (note?: string) => void } | null>(null);
  const [dialog, setDialog] = useState<
    | { kind: 'picker' }
    | { kind: 'plates' }
    | { kind: 'discard' }
    | { kind: 'edit'; set: DraftSet; values: FormValues; problems: SetProblem[]; failed?: boolean }
    | { kind: 'timer' | 'reminder' | 'rename'; exercise: Exercise }
    | null
  >(null);
  const [settingsFailed, setSettingsFailed] = useState(false);
  const [settingsAttempt, setSettingsAttempt] = useState(0);
  const routineName = typeof draft === 'object' && draft !== null ? draft.routine?.name : undefined;
  useDocumentTitle(routineName ?? t('active.title'));
  const watchRemoval = useFocusAfterRemoval();
  const heading = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLElement>(null);
  // "Add set" (or a picked exercise) opens the set form: its first field takes focus. On a touch screen the form itself
  // takes it, so the on-screen keyboard does not open over the prefilled values.
  const [formOpened, setFormOpened] = useState(0);
  useEffect(() => {
    if (formOpened === 0) return;
    if (window.matchMedia?.('(pointer: coarse)').matches) formRef.current?.focus();
    else formRef.current?.querySelector('input')?.focus();
  }, [formOpened]);

  useEffect(() => {
    let live = true;
    void data.loadDraft(accountId).then((found) => {
      if (!live) return;
      if (!found.ok) return setDraft('unreadable');
      setDraft(found.value);
      // UI-D23: a recovered draft with saved sets says so once (UIAC-SCR021-04).
      if (found.value !== null && found.value.status === 'in_progress' && found.value.sets.length > 0) {
        toast.show({ text: t('active.resumed'), tone: 'info' });
      }
      if (found.value === null) nav.go(nav.workouts, { replace: true });
    });
    return () => {
      live = false;
    };
    // Loads once per screen: nav and features change identity on every connectivity flip, and a rerun mid-workout
    // would show the resumed notice again and could replace a newer in-memory draft with the older device copy.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, accountId]);

  useEffect(() => {
    let live = true;
    const failed = () => live && setSettingsFailed(true);
    void data.listExercises().then((r) => (r.ok ? live && setExercises(r.value) : failed()));
    if (features.restTimer) void data.restTimers().then((r) => (r.ok ? live && setTimers(r.value) : failed()));
    if (features.reminder) void data.reminders().then((r) => (r.ok ? live && setReminders(r.value) : failed()));
    if (features.plates) void data.equipment().then((r) => (r.ok ? live && setEquipment(r.value) : failed()));
    return () => {
      live = false;
    };
    // Read again only on Retry: features changes identity on every connectivity flip.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, accountId, settingsAttempt]);

  const shownSession = typeof draft === 'object' && draft !== null ? draft.sessionId : null;
  /**
   * The one way the draft changes: the stored draft is read again, changed and written. Nothing is written to a draft
   * that is gone, was replaced or may have been sent (D-426, BR-019).
   */
  const persist = useCallback(
    (change: (latest: WorkoutDraft) => WorkoutDraft): Promise<boolean> => {
      const write = async (): Promise<boolean> => {
        const found = await data.loadDraft(accountId);
        if (!found.ok) {
          setMessage(t('active.storageFailed'));
          return false;
        }
        const latest = found.value;
        if (latest === null || latest.sessionId !== shownSession) {
          nav.go(nav.workouts, { replace: true });
          return false;
        }
        if (latest.status === 'unconfirmed' || latest.finishOperationId !== null) {
          setDraft(latest);
          return false;
        }
        const next = change(latest);
        const stored = await data.saveDraft(next);
        if (!stored.ok) {
          if (stored.error.kind !== 'finish_in_flight') setMessage(t('active.storageFailed'));
          return false;
        }
        setDraft(next);
        return true;
      };
      return withDraftLock(accountId, write);
    },
    [data, accountId, nav, shownSession],
  );

  const choose = async (exercise: Exercise, active: WorkoutDraft, takeFocus = true) => {
    setDialog(null);
    setCurrent({ id: exercise.id, name: exercise.name });
    setProblems([]);
    // The values of the exercise chosen before are never shown, or saved, under this one.
    // The unit of the saved equipment stands until a prefill answers.
    setForm({ ...EMPTY, unit: equipment?.unit ?? null });
    setPrefillHint(null);
    formTouched.current = false;
    if (takeFocus) setFormOpened((n) => n + 1);
    const seq = ++chooseSeq.current;
    const prefill = await data.resumePrefill(exercise.id, active);
    if (chooseSeq.current !== seq || formTouched.current || !prefill) return;
    setForm(toForm(prefill));
    setPrefillHint(
      prefill.from.kind === 'previous_session'
        ? t('active.prefillFrom', { date: shortDate(prefill.from.sessionDate, civilDateAt(now(), ctx.zone)) })
        : null,
    );
  };

  // A workout that follows a routine opens on its first exercise with sets left, once per screen.
  const planOpened = useRef(false);
  useEffect(() => {
    if (planOpened.current || typeof draft !== 'object' || draft === null) return;
    planOpened.current = true;
    if (!draft.routine || draft.status === 'unconfirmed' || draft.finishOperationId !== null) return;
    const next = exercisePlan(draft).find((e) => e.planned !== null && e.saved < e.planned.sets);
    if (!next) return;
    void Promise.resolve().then(() =>
      choose({ id: next.exerciseId, name: next.exerciseName, revision: 1 }, draft, false),
    );
    // `choose` changes identity on every render; the ref keeps this to the first loaded draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  if (draft === 'loading') return <LoadingState rows={3} label={t('active.title')} />;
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
  // A stored finish id means the finish may have been sent, whatever the status says (D-426, BR-019).
  const frozen = active.status === 'unconfirmed' || active.finishOperationId !== null;
  // While the finish is sent the screen is read-only too: a change now would not be in what was sent.
  const readOnly = frozen || busy;

  const saveSet = async () => {
    if (!current || savingSet.current) return;
    const valid = validateSet(form);
    if (!valid.ok) return setProblems(valid.error);
    setProblems([]);
    const timer = timers.find((x) => x.exerciseId === current.id);
    const savedAt = now();
    const setId = newId();
    const added = { ...valid.value, id: setId, exerciseId: current.id, exerciseName: current.name, savedAt };
    const rest = features.restTimer && timer?.enabled ? timer.durationSeconds : null;
    if (rest) prepareRestEndSound();
    let count = 0;
    savingSet.current = true;
    const stored = await persist((latest) => {
      let next = addSet(latest, added);
      // F-046: a new set of an exercise that is in a superset joins its group.
      const group = superset?.groupOf(latest, added.exerciseId);
      if (group !== undefined) next = assignGroup(next, [setId], group);
      if (rest) {
        next = { ...next, restTimerRun: { exerciseId: added.exerciseId, startedAt: savedAt, durationSeconds: rest } };
      }
      count = next.sets.length;
      return next;
    });
    savingSet.current = false;
    if (!stored) return;
    setMessage(null);
    setFinishProblem(null);
    setPrefillHint(null);
    toast.show({
      text: t('active.setSavedAnnounce', { n: String(count), summary: setSummary(valid.value) }),
      tone: 'ok',
    });
  };

  const removeSet = async (set: DraftSet) => {
    watchRemoval(document.querySelector(`[data-set="${set.id}"]`), () => heading.current);
    if (!(await persist((latest) => deleteSet(latest, set.id)))) return;
    toast.show({
      text: t('active.setDeleted'),
      tone: 'info',
      action: {
        label: t('action.undoDelete'),
        onPress: () =>
          void persist((latest) => (latest.sets.some((x) => x.id === set.id) ? latest : restoreSet(latest, set))),
      },
    });
  };

  const finish = async () => {
    if (active.sets.length === 0) return setFinishProblem(t('active.finishNeedsSet'));
    setBusy(true);
    setFinishState(null);
    setFinishProblem(null);
    // Behind the writes already started, and with what is stored: another tab may have saved sets.
    const found = await withDraftLock(accountId, () => data.loadDraft(accountId));
    if (!found.ok || found.value === null) {
      setBusy(false);
      if (!found.ok) return setFinishProblem(t('active.finishFailed'));
      return nav.go(nav.workouts, { replace: true });
    }
    const outcome = await data.finishDraft(found.value, { now: now(), online: ctx.online });
    if (outcome.kind === 'finished' || outcome.kind === 'already_confirmed') {
      const leave = (note?: string) => {
        const text =
          outcome.kind === 'finished'
            ? (finishStatus?.confirmedText() ?? t('active.finished'))
            : t('active.alreadySaved');
        const tone = note || outcome.kind === 'finished' ? 'ok' : 'info';
        toast.show({ text: note ?? text, tone }, { afterNavigation: mounted.current });
        if (mounted.current) nav.go(nav.session(outcome.sessionId), { replace: true });
      };
      if (routineKeep && found.value.routine) {
        setConfirmed(true);
        // The draft is gone from the device: no rest countdown and no "unconfirmed" state stay behind the dialog.
        setDraft({ ...found.value, status: 'in_progress', finishOperationId: null, restTimerRun: null });
        const offer = await routineKeep.offer(found.value, outcome.sessionId);
        if (offer && mounted.current) return setKeep({ offer, leave });
      }
      return leave();
    }
    setBusy(false);
    switch (outcome.kind) {
      case 'superseded':
        return nav.go(nav.workouts, { replace: true });
      case 'offline':
        setFinishState('offline');
        return setFinishProblem(t('active.offlineFinish'));
      case 'unconfirmed':
        setDraft(outcome.draft);
        return setFinishProblem(t('active.unconfirmed'));
      case 'unauthenticated':
        setDraft(outcome.draft);
        return ctx.sessionEnded();
      case 'rejected':
        setDraft(outcome.draft);
        setFinishState('draft_kept');
        return setFinishProblem(t(outcome.error.kind === 'consent_required' ? 'consent.required' : 'active.rejected'));
      case 'storage_unavailable':
        return setFinishProblem(t('active.finishFailed'));
    }
  };

  const closeKeep = (next: () => void) => {
    afterDialogClosed(next);
    setKeep(null);
  };

  const discard = async () => {
    // Leaving before the confirmation took back its history entry would be undone by that step (CMP-012).
    const closed = new Promise<void>((resolve) => afterDialogClosed(resolve));
    setDialog(null);
    // On the stored draft, as `persist`: another tab may have sent this one or started the next (D-426, BR-019).
    const done = await withDraftLock(accountId, async () => {
      const found = await data.loadDraft(accountId);
      if (!found.ok) return found;
      if (found.value === null || found.value.sessionId !== active.sessionId) return ok(null);
      const removed = await data.discardDraft(found.value);
      if (!removed.ok) setDraft(found.value);
      return removed;
    });
    if (!done.ok)
      return setMessage(
        done.error.kind === 'unconfirmed' ? t('active.unconfirmedNoDiscard') : t('active.discardFailed'),
      );
    await closed;
    nav.go(nav.workouts, { replace: true });
  };

  const changeDate = async (raw: string) => {
    const parsed = parseCivilDate(raw);
    if (parsed.ok) await persist((latest) => ({ ...latest, sessionDate: parsed.value }));
  };

  const settingsError = settingsFailed ? (
    <div>
      <p role="alert">{tAuditW3('active.settingsFailed')}</p>
      <Button
        variant="secondary"
        onPress={() => {
          setSettingsFailed(false);
          setSettingsAttempt((n) => n + 1);
        }}
      >
        {tAuditW3('active.settingsRetry')}
      </Button>
    </div>
  ) : null;

  const exerciseOf = (id: Uuid, name: string): Exercise =>
    exercises.find((e) => e.id === id) ?? { id, name, revision: 1 };

  // ADR-062: the exercise being logged comes first; the others wait in an open disclosure below the logger.
  const order = exercisePlan(active);
  const chosen = !readOnly && current ? current.id : null;
  const position = order.findIndex((e) => e.exerciseId === chosen) + 1;
  // The chosen exercise has its card before its first set too.
  const shownFirst =
    chosen === null || !current
      ? order
      : [order[position - 1] ?? { exerciseId: current.id, exerciseName: current.name, planned: null, saved: 0 }];
  const others = chosen === null ? [] : order.filter((e) => e.exerciseId !== chosen);

  const block = ({ exerciseId, exerciseName, planned, saved }: (typeof order)[number]) => {
    const exercise = exerciseOf(exerciseId, exerciseName);
    const reminder = reminders.find((r) => r.exerciseId === exerciseId && r.deletedAt === null);
    const timer = timers.find((x) => x.exerciseId === exerciseId);
    const pause =
      timer?.enabled && timer.durationSeconds !== null
        ? t('timer.running', { time: formatCountdown(timer.durationSeconds) })
        : t('exercise.pause');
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
      ...(superset && saved > 0 ? superset.menuItems({ draft: active, exerciseId, persist }) : []),
    ];
    const headId = 'ex-' + exerciseId;
    const named = (action: string, set: DraftSet, index: number) =>
      t('a11y.itemAction', {
        action,
        item: t('a11y.setItem', { n: String(index + 1), summary: setSummary(set), exercise: exercise.name }),
      });
    return (
      <section key={exerciseId} className="strength__block" aria-labelledby={headId}>
        {chosen === exerciseId ? (
          <div className="strength__hero">
            <HeroImage
              art={document.documentElement.dataset.theme === 'femeie' ? 'original-f-work' : 'original-b-work'}
              variant="banner"
            />
            <p className="strength__position">
              {t('active.position', {
                n: String(position || order.length + 1),
                total: String(position ? order.length : order.length + 1),
              })}
            </p>
          </div>
        ) : null}
        <div className="strength__block-head">
          <h2 id={headId}>{exercise.name}</h2>
          {features.restTimer && !readOnly ? (
            <Button
              variant="text"
              accessibleName={t('a11y.itemAction', { action: pause, item: exercise.name })}
              onPress={() => setDialog({ kind: 'timer', exercise })}
            >
              {pause}
            </Button>
          ) : null}
          {items.length > 0 && !readOnly ? (
            <MenuButton label={t('exercise.menu', { exercise: exercise.name })} items={items} />
          ) : null}
        </div>
        {previousSet && !readOnly && current?.id === exerciseId ? (
          <previousSet.Label exerciseId={current.id} routine={active.routine} today={civilDateAt(now(), ctx.zone)} />
        ) : null}
        {superset ? <superset.Cue draft={active} exerciseId={exerciseId} /> : null}
        {reminder ? <p className="strength__cue">{t('reminder.cue', { text: reminder.body })}</p> : null}
        {reminder ? <p className="strength__cue">{t('reminder.private')}</p> : null}
        {(() => {
          const sets = active.sets.filter((s) => s.exerciseId === exerciseId);
          const total = Math.max(sets.length, planned?.sets ?? 0);
          if (total === 0) return null;
          const rows = (previous: PreviousSetValues[] | null) => {
            const before = (index: number) => {
              if (previous === null) return null;
              const p = previous[index];
              const value = p
                ? t('active.table.loadReps', { load: formatDecimal(p.loadValue), reps: String(p.reps) })
                : t('active.table.none');
              return (
                <span className="strength__cell">
                  <span aria-hidden="true">{value}</span>
                  <span className="visually-hidden">{t('active.table.previousValue', { value })}</span>
                </span>
              );
            };
            const state = (kind: 'saved' | 'current' | 'planned') => (
              <span className={'strength__state strength__state--' + kind}>
                {kind === 'saved' ? <Icon name="check" /> : null}
                <span className="visually-hidden">{t(`active.state.${kind}`)}</span>
              </span>
            );
            return (
              <div className="b10-table">
                <div className="strength__cols" aria-hidden="true">
                  <span>{t('active.table.set')}</span>
                  {previous === null ? null : <span>{t('active.table.previous')}</span>}
                  <span>{t('active.table.load')}</span>
                  <span>{t('active.table.reps')}</span>
                  <span>{t('active.table.state')}</span>
                </div>
                <ol className="strength__sets strength__sets--numbered">
                  {sets.map((s, index) => (
                    <li key={s.id} data-set={s.id} className="strength__set">
                      {before(index)}
                      <span className="strength__cell" aria-hidden="true">
                        {t('active.table.loadValue', { load: formatDecimal(s.loadValue), unit: s.loadUnit })}
                      </span>
                      <span className="strength__cell" aria-hidden="true">
                        {s.reps}
                      </span>
                      <span className="visually-hidden">{setSummary(s)}</span>
                      {state('saved')}
                      <span className="b10-extras">
                        {effort ? (
                          <effort.Control
                            set={s}
                            item={t('a11y.setItem', {
                              n: String(index + 1),
                              summary: setSummary(s),
                              exercise: exercise.name,
                            })}
                            frozen={readOnly}
                            onSave={(value) => persist((latest) => setEffort(latest, s.id, value))}
                          />
                        ) : null}
                        {warmup && readOnly ? <warmup.Marker set={s} /> : null}
                        {warmup && !readOnly ? (
                          <warmup.Toggle
                            set={s}
                            onChange={(isWarmup) => void persist((latest) => setWarmup(latest, s.id, isWarmup))}
                          />
                        ) : null}
                        {readOnly ? null : (
                          <SetActions
                            editName={named(t('active.editSet'), s, index)}
                            deleteName={named(t('active.deleteSet'), s, index)}
                            onEdit={() => setDialog({ kind: 'edit', set: s, values: toForm(s), problems: [] })}
                            onDelete={() => void removeSet(s)}
                          />
                        )}
                      </span>
                    </li>
                  ))}
                  {Array.from({ length: total - sets.length }, (_, i) => {
                    const index = sets.length + i;
                    const reps = planned ? repsRange(planned) : '';
                    const next = chosen === exerciseId && i === 0;
                    return (
                      <li key={index} className={'strength__set strength__set--planned' + (next ? ' is-current' : '')}>
                        {before(index)}
                        <span className="strength__cell" aria-hidden="true">
                          {t('active.table.none')}
                        </span>
                        <span className="strength__cell" aria-hidden="true">
                          {planned?.hold ? t('active.table.holdValue', { reps }) : reps}
                        </span>
                        <span className="visually-hidden">
                          {t(planned?.hold ? 'active.plannedHold' : 'active.plannedSet', {
                            n: String(index + 1),
                            reps,
                          })}
                        </span>
                        {state(next ? 'current' : 'planned')}
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          };
          return previousSet ? (
            <previousSet.Sets exerciseId={exerciseId} routineId={active.routine?.id ?? null}>
              {rows}
            </previousSet.Sets>
          ) : (
            rows(null)
          );
        })()}
        {readOnly ? null : current?.id === exerciseId ? (
          <section
            ref={formRef}
            tabIndex={-1}
            className="strength__form"
            aria-label={t('active.setForm', { exercise: current.name })}
          >
            <SetFields
              values={form}
              steppers
              problems={problems}
              onChange={(values) => {
                formTouched.current = true;
                setForm(values);
              }}
              {...(prefillHint ? { hint: prefillHint } : {})}
            />
            <div className="btn-group btn-group--stack">
              <Button variant="primary" icon="check" onPress={() => void saveSet()}>
                {t('active.saveSet')}
              </Button>
            </div>
            {features.plates ? (
              <div className="btn-group btn-group--stack">
                <Button variant="secondary" onPress={() => setDialog({ kind: 'plates' })}>
                  {t('active.plates')}
                </Button>
              </div>
            ) : null}
          </section>
        ) : (
          <div className="btn-group btn-group--stack">
            <Button
              variant="secondary"
              onPress={() => void choose(exercise, active)}
              accessibleName={t('a11y.itemAction', { action: t('active.addSet'), item: exercise.name })}
            >
              {t('active.addSet')}
            </Button>
          </div>
        )}
      </section>
    );
  };

  const finishButton = (
    <Button
      variant={active.sets.length > 0 ? 'secondary' : 'primary'}
      busy={busy}
      onPress={() => void finish()}
      {...(active.sets.length === 0 ? { blockedReason: t('active.finishNeedsSet') } : {})}
    >
      {frozen ? t('action.retry') : t('active.finish')}
    </Button>
  );

  return (
    <section className="strength">
      <div className="strength__head">
        <div className="b10-title">
          <h1 ref={heading} tabIndex={-1} className="screen__title">
            {active.routine?.name ?? t('active.title')}
          </h1>
          {frozen ? null : <Elapsed startedAt={active.startedAt} now={now} />}
        </div>
        {active.sets.length > 0 ? finishButton : null}
        {/* What a finish answered, next to the button that was pressed. */}
        <Problem text={finishProblem} />
      </div>
      {frozen ? <StatusTag tone="warn" text={t('workouts.unconfirmedCard')} /> : null}
      {finishState === 'offline' ? <StatusTag tone="info" text={t('active.stateOffline')} /> : null}
      {finishState === 'draft_kept' ? <StatusTag tone="error" text={t('active.stateDraftKept')} /> : null}
      {finishStatus ? (
        // Not yet confirmed while a finish is in flight or after any answer that leaves the draft here (D-317).
        <finishStatus.Status
          state={confirmed ? 'confirmed' : busy || frozen || finishState !== null ? 'pending' : null}
        />
      ) : null}
      <p role="status">{frozen ? t('active.unconfirmedReadOnly') : null}</p>
      {settingsError}

      {shownFirst.map(block)}

      {/* The rest countdown stays above the bottom navigation while the page scrolls. */}
      <div className="strength__bar">
        <RestTimerCountdown
          run={active.restTimerRun}
          now={now}
          busy={busy}
          onStop={() => void persist((latest) => ({ ...latest, restTimerRun: null }))}
          onAdjust={(seconds) =>
            void persist((latest) =>
              latest.restTimerRun
                ? {
                    ...latest,
                    restTimerRun: {
                      ...latest.restTimerRun,
                      durationSeconds: Math.max(15, latest.restTimerRun.durationSeconds + seconds),
                    },
                  }
                : latest,
            )
          }
        />
        {/* A failed edit-save says so inside its dialog: the page is behind the modal. */}
        <Problem text={dialog?.kind === 'edit' && dialog.failed ? null : message} />
      </div>

      {others.length > 0 ? (
        <details className="strength__others">
          <summary>{t('active.others', { n: String(others.length) })}</summary>
          {others.map(block)}
        </details>
      ) : null}

      <details className="strength__date">
        <summary>
          <span>{t('active.date')}</span> <strong>{shortDate(active.sessionDate, civilDateAt(now(), ctx.zone))}</strong>
        </summary>
        <TextField
          label={t('active.date')}
          type="date"
          value={active.sessionDate}
          readOnly={readOnly}
          onChange={(v) => void changeDate(v)}
        />
      </details>

      {readOnly ? null : (
        <div className="btn-group btn-group--stack">
          <Button variant="secondary" icon="plus" onPress={() => setDialog({ kind: 'picker' })}>
            {t('active.addExercise')}
          </Button>
          {active.sets.length === 0 ? finishButton : null}
          <Button variant="danger" onPress={() => setDialog({ kind: 'discard' })}>
            {t('active.discard')}
          </Button>
        </div>
      )}

      <ExercisePicker
        ctx={ctx}
        open={dialog?.kind === 'picker'}
        exercises={exercises}
        places={places}
        Catalog={Catalog}
        used={new Set(order.map((e) => e.exerciseId))}
        loadError={settingsError}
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
            void persist((latest) => ({
              ...latest,
              sets: latest.sets.map((s) => (s.exerciseId === renamed.id ? { ...s, exerciseName: renamed.name } : s)),
            }));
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
          dirty={JSON.stringify(dialog.values) !== JSON.stringify(toForm(dialog.set))}
          onClose={() => setDialog(null)}
          footer={
            <Button
              variant="primary"
              onPress={() => {
                const valid = validateSet(dialog.values);
                if (!valid.ok) return setDialog({ ...dialog, problems: valid.error });
                setMessage(null);
                void persist((latest) => editSet(latest, dialog.set.id, valid.value)).then((saved) => {
                  if (saved) return setDialog(null);
                  setDialog((open) => (open?.kind === 'edit' ? { ...open, failed: true } : open));
                });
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
          <Problem text={dialog.failed ? message : null} />
        </Dialog>
      ) : null}
      {routineKeep && keep ? (
        <routineKeep.Dialog
          offer={keep.offer}
          accountId={accountId}
          onLeave={(note) => closeKeep(() => keep.leave(note))}
          onSessionEnded={() => closeKeep(ctx.sessionEnded)}
        />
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
