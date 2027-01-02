// The native active workout (F-008 Set logging, F-018, F-019, F-048 Rest timer; web: SCR-021). Every saved set is written to
// the device draft before it shows (T-082); the draft lives in the native device store and survives closing the app (F-019,
// ADR-010), and it is removed only after the server confirms the finish (D-426). An unconfirmed finish freezes the draft
// and offers Retry with the same operation id; discard is refused until an answer. A finish answered `unauthenticated`
// freezes the draft the same way and opens sign-in (SM-3 row 18, D-486). Offline finishing is not built: the draft stays
// on the device and finishing needs the connection (D-317). The rest timer counts from the saved set's own time, so it is
// right after a relaunch too (`restCountdown`, the web's function).
import { formatDecimal } from '@reps/i18n';
import { repsRange } from '@reps/app-core/strength';
import { pluralText } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import { t } from '@reps/i18n';
import { tAuditW3 } from '@reps/i18n/audit-w3';
import { tRunD } from '@reps/i18n/run-d';
import {
  addSet,
  deleteSet,
  editSet,
  exercisePlan,
  findSameName,
  restoreSet,
  searchExerciseList,
  setEffort,
  strengthData,
  validateDuration,
  validateEffort,
  validateSet,
  type DraftSet,
  type Equipment,
  type Exercise,
  type Reminder,
  type RestTimer,
  type SetProblem,
  type WorkoutDraft,
  type PreviousSetValues,
  backendEquipmentTags,
  filterByEquipment,
} from '@reps/domain-strength';
import type { Uuid } from '@reps/shared/ids';
import { civilDateAt } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  BottomSheet,
  Button,
  Checkbox,
  List,
  ListRow,
  MenuButton,
  Screen,
  StatusBanner,
  Surface,
  TextButton,
  TextField,
  useTheme,
  HeroImage,
  useDesign,
} from '@reps/ui-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert, View } from 'react-native';
import { newId, pendingKey, runWithPending } from '../../platform/journal.ts';
import { cancelRestEndNotification, useRestEndNotification } from '../../platform/rest-alerts.ts';
import { FEATURE_F_007, FEATURE_F_050, FEATURE_F_052, FEATURE_F_057 } from '../feature-constants.ts';
import { confirmDiscard as askDiscard } from '../confirm-discard.ts';
import { useJournalContext } from '../journal-context.ts';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { readChosenPlace } from '../../platform/places.ts';
import { strengthRoutes } from '../routes.ts';
import { PlatesPanel, RenamePanel, ReminderPanel, restoreReminder } from './ExercisePanels.tsx';
import { ExerciseCatalog } from './ExerciseCatalog.tsx';
import { queueDraftWrite } from './draft-writes.ts';
import { finishEffect, isFrozen } from './finish-effect.ts';
import { MenuSpace, SetHeader, SetLine } from './SetTable.tsx';
import { PreviousSetLabel, PreviousSetsRead } from './PreviousSetLabel.tsx';
import { Elapsed } from './Elapsed.tsx';
import { RestCountdown } from './RestCountdown.tsx';
import { EMPTY, SetFields, toForm, type FormValues } from './SetFields.tsx';
import { commandText, effortText, setSummary, shortDate } from './shared.ts';
import { LoadingLine } from '../ui.tsx';

/** C-ST-02 over the typed name: the exercises of the person, a search and the way to create one (online only). */
function ExercisePicker(props: {
  exercises: Exercise[];
  online: boolean;
  onPick: (exercise: Exercise) => void;
  onCreated: (exercise: Exercise, warning?: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { exercises, online, onPick, onCreated, onClose } = props;
  const { accountId } = useJournalContext();
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [creating, once] = useSingleFlight();
  const typed = query.trim();
  // F-052: the chosen place hides the exercises that need other equipment, as the web picker does.
  const [placeTags, setPlaceTags] = useState<ReadonlyArray<string> | null>(null);
  useEffect(() => {
    if (!FEATURE_F_052 || accountId === null) return;
    let live = true;
    void readChosenPlace(accountId).then(async (id) => {
      if (id === null) return;
      const found = await backendEquipmentTags.locations();
      const place = found.ok ? found.value.find((p) => p.id === id) : undefined;
      if (live && place) setPlaceTags(place.equipmentTags);
    });
    return () => {
      live = false;
    };
  }, [accountId]);
  const found = searchExerciseList(typed, exercises);
  const matches = placeTags === null ? found : filterByEquipment(found, placeTags);
  const hidden = found.length - matches.length;
  const exact = findSameName(typed, exercises);

  const create = async () => {
    if (accountId === null) return;
    if (!online) return setMessage(t('picker.offlineCreate'));
    const done = await runWithPending(pendingKey(accountId, 'strength_create_exercise'), typed, (operationId) =>
      strengthData.createExercise(typed, { operationId, accountId }),
    );
    if (!done.ok) return setMessage(commandText(done.error));
    onCreated(done.value.exercise);
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <TextField label={t('picker.search')} value={query} autoCapitalize="none" onChangeText={setQuery} />
      {exercises.length === 0 && typed === '' ? <AppText color="muted">{t('picker.empty')}</AppText> : null}
      {typed !== '' && found.length === 0 ? <AppText color="muted">{t('picker.noMatch')}</AppText> : null}
      {hidden > 0 ? (
        <AppText variant="caption" color="muted">
          {pluralText(tPlaces('strength.location.hidden', { n: String(hidden) }), hidden)}
        </AppText>
      ) : null}
      <List>
        {matches.map((exercise) => (
          <ListRow key={exercise.id} title={exercise.name} onPress={() => onPick(exercise)} />
        ))}
      </List>
      {typed !== '' && !exact ? (
        <Button
          variant="secondary"
          label={t('picker.create', { name: typed })}
          disabled={creating}
          onPress={() => once(create)}
        />
      ) : null}
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {FEATURE_F_007 && accountId !== null ? (
        <ExerciseCatalog
          accountId={accountId}
          query={query}
          online={online}
          exercises={exercises}
          onCreated={onCreated}
        />
      ) : null}
      <Button variant="secondary" label={t('action.close')} onPress={onClose} />
    </View>
  );
}

/** F-048: the rest timer setting of one exercise (C-ST-15): on or off and the duration in minutes and seconds. */
function RestTimerPanel(props: {
  exercise: Exercise;
  timer: RestTimer | null;
  onChanged: (timer: RestTimer) => void;
  onStale: () => void;
  onInput: () => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const { exercise, timer, onChanged, onStale, onInput, onClose } = props;
  const { accountId } = useJournalContext();
  const seconds = timer?.durationSeconds ?? null;
  const [enabled, setEnabled] = useState(timer?.enabled ?? false);
  const [min, setMin] = useState(seconds === null ? '' : String(Math.floor(seconds / 60)));
  const [sec, setSec] = useState(seconds === null ? '' : String(seconds % 60));
  const [error, setError] = useState<string | null>(null);
  const [saving, once] = useSingleFlight();

  const save = async () => {
    if (accountId === null) return;
    let duration: number | null = timer?.durationSeconds ?? null;
    if (enabled || min.trim() !== '' || sec.trim() !== '') {
      const valid = validateDuration(min, sec);
      if (!valid.ok) return setError(t('timer.durationInvalid'));
      duration = valid.value;
    }
    const timerInput = {
      exerciseId: exercise.id,
      baseRevision: timer?.revision ?? 0,
      enabled,
      durationSeconds: duration,
    };
    const done = await runWithPending(
      pendingKey(accountId, 'strength_rest_timer', exercise.id),
      timerInput,
      (operationId) => strengthData.setRestTimer(timerInput, { operationId, accountId }),
    );
    if (!done.ok) {
      if (done.error.kind === 'stale_revision') onStale();
      return setError(commandText(done.error));
    }
    onChanged(done.value);
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <Checkbox label={t('timer.enable')} checked={enabled} onChange={(v) => (setEnabled(v), onInput())} />
      <AppText variant="caption" color="muted">
        {t('timer.duration')}
      </AppText>
      <TextField
        label={t('timer.minutes')}
        value={min}
        keyboardType="number-pad"
        onChangeText={(v) => (setMin(v), onInput())}
      />
      <TextField
        label={t('timer.seconds')}
        value={sec}
        keyboardType="number-pad"
        onChangeText={(v) => (setSec(v), onInput())}
      />
      {error ? <StatusBanner tone="error" message={error} /> : null}
      <Button label={t('action.save')} disabled={saving} onPress={() => once(save)} />
      <Button variant="secondary" label={t('action.close')} onPress={onClose} />
    </View>
  );
}

type Panel =
  | { kind: 'picker' }
  | { kind: 'timer'; exercise: Exercise }
  | { kind: 'reminder'; exercise: Exercise }
  | { kind: 'rename'; exercise: Exercise }
  | { kind: 'plates' }
  | { kind: 'edit'; set: DraftSet; values: FormValues; problems: SetProblem[] }
  | { kind: 'effort'; set: DraftSet; text: string; error: string | null }
  | null;

export function ActiveWorkoutScreen() {
  const design = useDesign();
  const theme = useTheme();
  const { accountId, online, now, zone } = useJournalContext();
  const [draft, setDraft] = useState<WorkoutDraft | null | 'loading' | 'unreadable'>('loading');
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [timers, setTimers] = useState<RestTimer[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [removedReminder, setRemovedReminder] = useState<Reminder | null>(null);
  const undoingReminder = useRef(false); // one reminder Undo at a time
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [current, setCurrent] = useState<{ id: Uuid; name: string } | null>(null);
  const [form, setForm] = useState<FormValues>(EMPTY);
  const [prefillHint, setPrefillHint] = useState<string | null>(null);
  const [unsavedSet, setUnsavedSet] = useState(false); // the set form holds typed values that are not saved
  const left = useRef(false); // the workout ended: the screen leaves without a question
  const chooseSeq = useRef(0); // only the latest choice's prefill answer fills the form (Task 793)
  const formTouched = useRef(false); // typed values are never replaced by a late prefill
  const [problems, setProblems] = useState<SetProblem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  // What a finish answered: shown under the header, next to the button that was pressed.
  const [finishProblem, setFinishProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [typed, setTyped] = useState(false); // the open panel holds input that is not saved
  const renamedNames = useRef(new Map<Uuid, string>()); // renames the draft may not have yet
  const [undo, setUndo] = useState<DraftSet | null>(null);
  const finishing = useRef(false); // set while the finish is sent: no write to the draft starts
  const saving = useRef(false); // a double press on "save set" saves one set
  const [settingsFailed, setSettingsFailed] = useState(false);
  const [settingsAttempt, setSettingsAttempt] = useState(0);
  const [resumed, setResumed] = useState(false);
  const [othersOpen, setOthersOpen] = useState(true);

  useEffect(() => {
    if (accountId === null) return;
    let live = true;
    void strengthData.loadDraft(accountId).then((found) => {
      if (!live) return;
      if (!found.ok) return setDraft('unreadable');
      setDraft(found.value);
      // A recovered draft with saved sets says so once (UIAC-SCR021-04).
      setResumed(found.value !== null && found.value.status === 'in_progress' && found.value.sets.length > 0);
      if (found.value === null) strengthRoutes.afterFinish();
    });
    return () => {
      live = false;
    };
  }, [accountId]);

  useEffect(() => {
    if (accountId === null) return;
    let live = true;
    const failed = () => live && setSettingsFailed(true);
    void strengthData.listExercises().then((r) => (r.ok ? live && setExercises(r.value) : failed()));
    void strengthData.restTimers().then((r) => (r.ok ? live && setTimers(r.value) : failed()));
    void strengthData.reminders().then((r) => (r.ok ? live && setReminders(r.value) : failed()));
    void strengthData.equipment().then((r) => (r.ok ? live && setEquipment(r.value) : failed()));
    return () => {
      live = false;
    };
  }, [accountId, settingsAttempt]);

  // F-048: the alert for a locked or background phone follows the draft's running rest.
  const restRun = typeof draft === 'object' && draft !== null ? draft.restTimerRun : null;
  useRestEndNotification(
    typeof draft !== 'object' || draft === null
      ? undefined
      : restRun
        ? Date.parse(restRun.startedAt) + restRun.durationSeconds * 1000
        : null,
  );
  useConfirmLeave(unsavedSet, left);
  const leaveEnded = () => {
    void cancelRestEndNotification();
    left.current = true;
    strengthRoutes.afterFinish();
  };

  /**
   * The one way the draft changes: the stored draft is read again, changed and written, one write at a time. Nothing is
   * written while the finish is sent, or to a draft whose finish may have been sent, or to one that is gone.
   */
  const updateDraft = useCallback(
    async (change: (draft: WorkoutDraft) => WorkoutDraft): Promise<boolean> => {
      if (accountId === null || finishing.current) return false;
      return queueDraftWrite(async () => {
        const found = await strengthData.loadDraft(accountId);
        if (!found.ok) {
          setMessage(t('active.readFailed'));
          return false;
        }
        if (!found.value) {
          left.current = true;
          strengthRoutes.afterFinish();
          return false;
        }
        if (isFrozen(found.value)) {
          setDraft(found.value);
          return false;
        }
        const next = change(found.value);
        const stored = await strengthData.saveDraft(next);
        if (!stored.ok) {
          setMessage(t('active.storageFailed'));
          return false;
        }
        setDraft(next);
        return true;
      });
    },
    [accountId],
  );

  /** A rename answered while the finish is sent is written once the draft takes writes again. */
  const applyRenames = useCallback(async () => {
    if (renamedNames.current.size === 0) return;
    await updateDraft((latest) => ({
      ...latest,
      sets: latest.sets.map((x) => {
        const name = renamedNames.current.get(x.exerciseId);
        return name === undefined ? x : { ...x, exerciseName: name };
      }),
    }));
  }, [updateDraft]);

  if (panel === null && typed) setTyped(false);

  /** Android back, "close" and "cancel": typed values are dropped only after a question. */
  const closeSheet = () => (typed ? askDiscard(() => setPanel(null)) : setPanel(null));

  /** A write refused as stale: read the exercises and their settings again, so the next try has their revisions. */
  const reload = () => setSettingsAttempt((n) => n + 1);

  const [previousSets, setPreviousSets] = useState(() => new Map<Uuid, PreviousSetValues[]>());
  const keepPrevious = useCallback(
    (exerciseId: Uuid, sets: PreviousSetValues[]) => setPreviousSets((all) => new Map(all).set(exerciseId, sets)),
    [],
  );
  // A workout that follows a routine opens on its first exercise with sets left, once per screen.
  const planOpened = useRef(false);
  useEffect(() => {
    if (planOpened.current || typeof draft !== 'object' || draft === null) return;
    planOpened.current = true;
    if (!draft.routine || isFrozen(draft)) return;
    const next = exercisePlan(draft).find((e) => e.planned !== null && e.saved < e.planned.sets);
    if (!next) return;
    const seq = ++chooseSeq.current;
    void Promise.resolve().then(async () => {
      setCurrent({ id: next.exerciseId, name: next.exerciseName });
      const prefill = await strengthData.resumePrefill(next.exerciseId, draft);
      if (chooseSeq.current !== seq || formTouched.current || !prefill) return;
      setForm(toForm(prefill));
      setPrefillHint(
        prefill.from.kind === 'previous_session'
          ? t('active.prefillFrom', { date: shortDate(prefill.from.sessionDate, civilDateAt(now(), zone)) })
          : null,
      );
    });
  }, [draft, now, zone]);

  if (accountId === null) return null;
  if (draft === 'loading')
    return (
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
        <LoadingLine />
      </Screen>
    );
  if (draft === 'unreadable') {
    return (
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
        <AppText variant="title">{t('active.title')}</AppText>
        <StatusBanner tone="error" message={t('workouts.draftUnreadable')} />
      </Screen>
    );
  }
  if (draft === null)
    return (
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
        <LoadingLine />
      </Screen>
    );
  const active = draft;
  const frozen = isFrozen(active);
  const readOnly = frozen || busy;
  const run = active.restTimerRun;

  const choose = async (exercise: Exercise) => {
    setPanel(null);
    setCurrent({ id: exercise.id, name: exercise.name });
    // The set form opens further down the screen than the press.
    AccessibilityInfo.announceForAccessibility(t('active.setForm', { exercise: exercise.name }));
    setProblems([]);
    // The values of the exercise chosen before are never shown, or saved, under this one.
    setForm(EMPTY);
    setPrefillHint(null);
    setUnsavedSet(false);
    formTouched.current = false;
    const seq = ++chooseSeq.current;
    const prefill = await strengthData.resumePrefill(exercise.id, active);
    if (chooseSeq.current !== seq || formTouched.current || !prefill) return;
    setForm(toForm(prefill));
    setPrefillHint(
      prefill.from.kind === 'previous_session'
        ? t('active.prefillFrom', { date: shortDate(prefill.from.sessionDate, civilDateAt(now(), zone)) })
        : null,
    );
  };

  const saveSet = async () => {
    if (!current || saving.current) return;
    const valid = validateSet(form);
    if (!valid.ok) return setProblems(valid.error);
    setProblems([]);
    const timer = timers.find((x) => x.exerciseId === current.id);
    const savedAt = now();
    const set = { ...valid.value, id: newId(), exerciseId: current.id, exerciseName: current.name, savedAt };
    saving.current = true;
    const saved = await updateDraft((latest) => {
      const next = addSet(latest, set);
      return timer?.enabled && timer.durationSeconds
        ? {
            ...next,
            restTimerRun: { exerciseId: set.exerciseId, startedAt: savedAt, durationSeconds: timer.durationSeconds },
          }
        : next;
    });
    saving.current = false;
    if (!saved) return;
    setMessage(null);
    setFinishProblem(null);
    setPrefillHint(null);
    setUnsavedSet(false);
    setUndo(null);
  };

  const removeSet = async (set: DraftSet) => {
    if (!(await updateDraft((latest) => deleteSet(latest, set.id)))) return;
    setUndo(set);
    AccessibilityInfo.announceForAccessibility(t('active.setDeleted'));
  };

  const restore = async (set: DraftSet) => {
    const restored = await updateDraft((latest) =>
      latest.sets.some((s) => s.id === set.id) ? latest : restoreSet(latest, set),
    );
    if (restored) setUndo(null);
  };

  const finish = async () => {
    if (finishing.current) return;
    if (active.sets.length === 0) return setFinishProblem(t('active.finishNeedsSet'));
    finishing.current = true;
    setBusy(true);
    setFinishProblem(null);
    // Queued behind the writes already started, and holding back later ones until the draft has its answer.
    const outcome = await queueDraftWrite(async () => {
      const found = await strengthData.loadDraft(accountId);
      if (!found.ok) return { kind: 'storage_unavailable' as const };
      return found.value ? strengthData.finishDraft(found.value, { now: now(), online }) : null;
    });
    // No draft: it was finished or discarded elsewhere.
    const effect = outcome ? finishEffect(outcome) : { next: 'done' as const };
    if (effect.next === 'done') return leaveEnded();
    finishing.current = false;
    setBusy(false);
    if ('draft' in effect && effect.draft) setDraft(effect.draft);
    if ('messageKey' in effect && effect.messageKey) setFinishProblem(t(effect.messageKey));
    await applyRenames();
    if (effect.next === 'signIn') {
      left.current = true;
      strengthRoutes.signIn();
    }
  };

  const discard = async () => {
    if (finishing.current) return;
    const done = await queueDraftWrite(async () => {
      const found = await strengthData.loadDraft(accountId);
      if (!found.ok) return { ok: false as const, error: { kind: 'storage_unavailable' as const } };
      if (!found.value) return { ok: true as const };
      if (isFrozen(found.value)) return { ok: false as const, error: { kind: 'unconfirmed' as const } };
      return strengthData.discardDraft(found.value);
    });
    if (!done.ok)
      return setMessage(
        done.error.kind === 'unconfirmed' ? t('active.unconfirmedNoDiscard') : t('active.discardFailed'),
      );
    leaveEnded();
  };

  const confirmDiscard = () =>
    Alert.alert(t('active.discard'), t('active.discardConfirm'), [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('active.discard'), style: 'destructive', onPress: () => void discard() },
    ]);

  const panelTitle = (open: NonNullable<Panel>): string => {
    switch (open.kind) {
      case 'picker':
        return t('picker.title');
      case 'timer':
        return t('timer.title', { exercise: open.exercise.name });
      case 'reminder':
        return t('reminder.title', { exercise: open.exercise.name });
      case 'rename':
        return t('rename.title');
      case 'plates':
        return t('plates.title');
      case 'edit':
        return t('active.editSet');
      case 'effort':
        return tRunD('strength.effort.title');
    }
  };
  /** F-050: empty clears the rating; anything but a whole number from 1 to 10 shows its problem and stores nothing. */
  const saveEffort = async (open: Extract<Panel, { kind: 'effort' }>) => {
    const valid = validateEffort(open.text);
    if (!valid.ok) {
      const error =
        valid.error.code === 'out_of_range'
          ? tRunD('strength.effort.outOfRange')
          : valid.error.code === 'not_integer'
            ? tRunD('strength.effort.notInteger')
            : t('form.number');
      return setPanel({ ...open, error });
    }
    if (await updateDraft((latest) => setEffort(latest, open.set.id, valid.value))) setPanel(null);
  };
  const saveEdit = (open: Extract<Panel, { kind: 'edit' }>) => {
    const valid = validateSet(open.values);
    if (!valid.ok) return setPanel({ ...open, problems: valid.error });
    const id = open.set.id;
    void updateDraft((latest) => editSet(latest, id, valid.value)).then((saved) => saved && setPanel(null));
  };
  const exerciseOf = (id: Uuid, name: string): Exercise =>
    exercises.find((e) => e.id === id) ?? { id, name, revision: 1 };

  // ADR-062: the exercise being logged comes first; the others wait below the logger and can be folded away.
  const order = exercisePlan(active);
  const chosen = !readOnly && current ? current.id : null;
  const shownFirst = order.filter((e) => chosen === null || e.exerciseId === chosen);
  const others = chosen === null ? [] : order.filter((e) => e.exerciseId !== chosen);
  const position = order.findIndex((e) => e.exerciseId === chosen) + 1;

  const saved = (exerciseId: Uuid) => active.sets.filter((s) => s.exerciseId === exerciseId).length;
  const previousCell = (previous: PreviousSetValues[] | null, index: number) => {
    if (previous === null) return null;
    const p = previous[index];
    const value = p
      ? t('active.table.loadReps', { load: formatDecimal(p.loadValue), reps: String(p.reps) })
      : t('active.table.none');
    return { value, label: t('active.table.previousValue', { value }) };
  };

  const block = ({ exerciseId, exerciseName, planned }: (typeof order)[number]) => {
    const exercise = exerciseOf(exerciseId, exerciseName);
    const previous = FEATURE_F_057 ? (previousSets.get(exerciseId) ?? []) : null;
    const reminder = reminders.find((r) => r.exerciseId === exerciseId && r.deletedAt === null);
    return (
      <View key={exerciseId} style={{ gap: theme.spacing.space2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText accessibilityRole="header" shrink>
            {exercise.name}
          </AppText>
          {readOnly ? null : (
            <MenuButton
              label={t('exercise.menu', { exercise: exercise.name })}
              closeLabel={t('action.close')}
              items={[
                { label: t('exercise.restTimer'), onPress: () => setPanel({ kind: 'timer', exercise }) },
                { label: t('exercise.reminder'), onPress: () => setPanel({ kind: 'reminder', exercise }) },
                { label: t('exercise.rename'), onPress: () => setPanel({ kind: 'rename', exercise }) },
                { label: t('exerciseHistory.title'), onPress: () => strengthRoutes.exerciseHistory(exercise.id) },
              ]}
            />
          )}
        </View>
        {FEATURE_F_057 && !readOnly && current?.id === exerciseId ? (
          <PreviousSetLabel exerciseId={current.id} routine={active.routine} today={civilDateAt(now(), zone)} />
        ) : null}
        {reminder ? <AppText color="muted">{t('reminder.cue', { text: reminder.body })}</AppText> : null}
        {reminder ? (
          <AppText variant="caption" color="muted">
            {t('reminder.private')}
          </AppText>
        ) : null}
        {FEATURE_F_057 ? (
          <PreviousSetsRead exerciseId={exerciseId} routineId={active.routine?.id ?? null} onFound={keepPrevious} />
        ) : null}
        <Surface
          style={{
            gap: theme.spacing.space2,
            padding: theme.spacing.space4,
            display: saved(exerciseId) > 0 || (planned?.sets ?? 0) > 0 ? 'flex' : 'none',
          }}
        >
          {saved(exerciseId) > 0 || (planned?.sets ?? 0) > 0 ? (
            <SetHeader previous={previous !== null} menu={!readOnly} />
          ) : null}
          {active.sets
            .filter((s) => s.exerciseId === exerciseId)
            .map((s, index) => (
              <SetLine
                key={s.id}
                number={index + 1}
                previous={previousCell(previous, index)}
                load={t('active.table.loadValue', { load: formatDecimal(s.loadValue), unit: s.loadUnit })}
                reps={String(s.reps)}
                {...(FEATURE_F_050 ? { note: effortText(s) } : {})}
                state="saved"
                menu={
                  readOnly ? null : (
                    <MenuButton
                      label={t('a11y.itemOptions', {
                        item: t('a11y.setItem', {
                          n: String(index + 1),
                          summary: setSummary(s),
                          exercise: exercise.name,
                        }),
                      })}
                      closeLabel={t('action.close')}
                      items={[
                        {
                          label: t('active.editSet'),
                          onPress: () => {
                            setMessage(null);
                            setPanel({ kind: 'edit', set: s, values: toForm(s), problems: [] });
                          },
                        },
                        ...(FEATURE_F_050
                          ? [
                              {
                                label: tRunD('strength.effort.title'),
                                onPress: () => {
                                  setMessage(null);
                                  const text = s.effort === undefined ? '' : String(s.effort);
                                  setPanel({ kind: 'effort', set: s, text, error: null });
                                },
                              },
                            ]
                          : []),
                        { label: t('active.deleteSet'), tone: 'danger', onPress: () => void removeSet(s) },
                      ]}
                    />
                  )
                }
              />
            ))}
          {Array.from({ length: Math.max(0, (planned?.sets ?? 0) - saved(exerciseId)) }, (_, i) => {
            const index = saved(exerciseId) + i;
            const reps = planned ? repsRange(planned) : '';
            return (
              <SetLine
                key={'planned-' + index}
                number={index + 1}
                previous={previousCell(previous, index)}
                load={t('active.table.none')}
                reps={planned?.hold ? t('active.table.holdValue', { reps }) : reps}
                label={t(planned?.hold ? 'active.plannedHold' : 'active.plannedSet', { n: String(index + 1), reps })}
                state={chosen === exerciseId && i === 0 ? 'current' : 'planned'}
                menu={readOnly ? null : <MenuSpace />}
              />
            );
          })}
        </Surface>
        {readOnly ? null : (
          <View style={{ gap: theme.spacing.space2 }}>
            {current?.id !== exerciseId ? (
              <TextButton
                icon="plus"
                label={t('active.addSet')}
                accessibilityLabel={t('a11y.itemAction', { action: t('active.addSet'), item: exercise.name })}
                onPress={() => void choose(exercise)}
              />
            ) : null}
          </View>
        )}
      </View>
    );
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <AppText variant="title" align="center">
            {active.routine?.name ?? t('active.title')}
          </AppText>
          {frozen ? null : <Elapsed startedAt={active.startedAt} now={now} />}
        </View>
        <Button
          variant="secondary"
          label={frozen ? t('action.retry') : t('active.finish')}
          disabled={busy || active.sets.length === 0}
          onPress={() => void finish()}
        />
      </View>
      {active.sets.length === 0 ? <AppText color="muted">{t('active.finishNeedsSet')}</AppText> : null}
      {finishProblem ? <StatusBanner tone="error" message={finishProblem} /> : null}
      {frozen ? <StatusBanner message={t('workouts.unconfirmedCard')} /> : null}
      {frozen ? <AppText>{t('active.unconfirmedReadOnly')}</AppText> : null}
      {resumed ? <StatusBanner message={t('active.resumed')} /> : null}

      {settingsFailed ? (
        <View style={{ gap: theme.spacing.space2 }}>
          <StatusBanner tone="error" message={tAuditW3('active.settingsFailed')} />
          <Button
            variant="secondary"
            label={tAuditW3('active.settingsRetry')}
            onPress={() => {
              setSettingsFailed(false);
              setSettingsAttempt((n) => n + 1);
            }}
          />
        </View>
      ) : null}

      {chosen === null ? null : (
        <View>
          <HeroImage art={design === 'femeie' ? 'original-f-work' : 'original-b-work'} variant="banner" />
          <View
            style={{
              position: 'absolute',
              top: theme.spacing.space2,
              left: theme.spacing.space2,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors.surface200,
              paddingHorizontal: theme.spacing.space2,
            }}
          >
            <AppText variant="caption" weight="700">
              {t('active.position', {
                n: String(position || order.length + 1),
                total: String(position ? order.length : order.length + 1),
              })}
            </AppText>
          </View>
        </View>
      )}
      {shownFirst.map(block)}

      {undo && !readOnly ? (
        <ListRow
          title={t('active.setDeleted')}
          trailing={<TextButton label={t('action.undoDelete')} onPress={() => void restore(undo)} />}
        />
      ) : null}

      {!readOnly && current ? (
        <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space6 }}>
          <AppText
            variant="caption"
            color="muted"
            accessibilityRole="header"
            accessibilityLabel={t('active.setForm', { exercise: current.name })}
          >
            {current.name}
          </AppText>
          <SetFields
            values={form}
            problems={problems}
            onChange={(values) => {
              formTouched.current = true;
              setUnsavedSet(true);
              setForm(values);
            }}
            hint={prefillHint ?? undefined}
            onSubmit={() => void saveSet()}
            steppers
          />
          <Button label={t('active.saveSet')} onPress={() => void saveSet()} />
          <Button variant="secondary" label={t('active.plates')} onPress={() => setPanel({ kind: 'plates' })} />
        </Surface>
      ) : null}

      {run ? (
        <RestCountdown
          run={run}
          now={now}
          onStop={readOnly ? undefined : () => void updateDraft((latest) => ({ ...latest, restTimerRun: null }))}
          onAdjust={
            readOnly
              ? undefined
              : (seconds) =>
                  void updateDraft((latest) =>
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
      ) : null}
      {others.length > 0 ? (
        <View style={{ gap: theme.spacing.space2 }}>
          <TextButton
            label={t('active.others', { n: String(others.length) })}
            expanded={othersOpen}
            onPress={() => setOthersOpen((open) => !open)}
          />
          {othersOpen ? others.map(block) : null}
        </View>
      ) : null}

      {!readOnly && panel ? (
        <BottomSheet open title={panelTitle(panel)} onClose={closeSheet} closeOnBackdrop={!typed}>
          {panel?.kind === 'edit' ? (
            <View style={{ gap: theme.spacing.space2 }}>
              <SetFields
                values={panel.values}
                problems={panel.problems}
                onChange={(values) => (setTyped(true), setPanel({ ...panel, values }))}
                onSubmit={() => saveEdit(panel)}
              />
              <Button label={t('action.saveChanges')} onPress={() => saveEdit(panel)} />
              {message ? <StatusBanner tone="error" message={message} /> : null}
              <Button variant="secondary" label={t('action.cancel')} onPress={closeSheet} />
            </View>
          ) : null}

          {panel?.kind === 'effort' ? (
            <View style={{ gap: theme.spacing.space2 }}>
              <TextField
                label={tRunD('strength.effort.field')}
                value={panel.text}
                keyboardType="number-pad"
                onChangeText={(text) => (setTyped(true), setPanel({ ...panel, text, error: null }))}
                {...(panel.error ? { errorText: panel.error } : {})}
              />
              <AppText variant="caption" color="muted">
                {tRunD('strength.effort.hint')}
              </AppText>
              <Button label={t('action.save')} onPress={() => void saveEffort(panel)} />
              {message ? <StatusBanner tone="error" message={message} /> : null}
              <Button variant="secondary" label={t('action.cancel')} onPress={closeSheet} />
            </View>
          ) : null}

          {panel?.kind === 'picker' ? (
            <ExercisePicker
              exercises={exercises}
              online={online}
              onPick={(exercise) => void choose(exercise)}
              onCreated={(exercise, warning) => {
                setExercises((all) => (all.some((e) => e.id === exercise.id) ? all : [...all, exercise]));
                void choose(exercise);
                if (warning) setMessage(warning);
              }}
              onClose={closeSheet}
            />
          ) : null}
          {panel?.kind === 'timer' ? (
            <RestTimerPanel
              exercise={panel.exercise}
              onStale={reload}
              timer={timers.find((x) => x.exerciseId === panel.exercise.id) ?? null}
              onChanged={(timer) => {
                setTimers((all) => [...all.filter((x) => x.exerciseId !== timer.exerciseId), timer]);
                setPanel(null);
              }}
              onInput={() => setTyped(true)}
              onClose={closeSheet}
            />
          ) : null}
          {panel?.kind === 'reminder' ? (
            <ReminderPanel
              exercise={panel.exercise}
              onStale={reload}
              reminder={reminders.find((r) => r.exerciseId === panel.exercise.id) ?? null}
              onChanged={(reminder) => {
                setReminders((all) => [...all.filter((r) => r.exerciseId !== reminder.exerciseId), reminder]);
                setPanel(null);
              }}
              onRemoved={(reminder) => {
                setRemovedReminder(reminder);
                AccessibilityInfo.announceForAccessibility(t('reminder.removed'));
              }}
              onInput={() => setTyped(true)}
              onClose={closeSheet}
            />
          ) : null}
          {panel?.kind === 'rename' ? (
            <RenamePanel
              exercise={exerciseOf(panel.exercise.id, panel.exercise.name)}
              onStale={reload}
              onInput={() => setTyped(true)}
              onRenamed={(renamed) => {
                setExercises((all) => all.map((e) => (e.id === renamed.id ? renamed : e)));
                // The answer comes late: apply the name to the draft as it is now, never to the one on screen at the press.
                renamedNames.current.set(renamed.id, renamed.name);
                void applyRenames();
                setCurrent((c) => (c?.id === renamed.id ? { id: renamed.id, name: renamed.name } : c));
                setPanel(null);
              }}
              onClose={closeSheet}
            />
          ) : null}
          {panel?.kind === 'plates' ? (
            <PlatesPanel
              equipment={equipment}
              initialTarget={{ value: form.load, unit: form.unit }}
              onSaved={setEquipment}
              onStale={reload}
              onInput={() => setTyped(true)}
              onClose={closeSheet}
            />
          ) : null}
        </BottomSheet>
      ) : null}
      {removedReminder ? (
        <ListRow
          title={t('reminder.removed')}
          trailing={
            <TextButton
              label={t('action.undoDelete')}
              onPress={() => {
                if (undoingReminder.current) return;
                undoingReminder.current = true;
                void restoreReminder(accountId, removedReminder).then((back) => {
                  undoingReminder.current = false;
                  if (!back.ok) {
                    if (back.error.kind === 'stale_revision') reload();
                    return setMessage(commandText(back.error));
                  }
                  const restored = { ...removedReminder, ...back.value };
                  setReminders((all) => [...all.filter((r) => r.exerciseId !== restored.exerciseId), restored]);
                  setRemovedReminder(null);
                });
              }}
            />
          }
        />
      ) : null}
      {!readOnly && panel === null ? (
        <Button
          variant="secondary"
          icon="plus"
          label={t('active.addExercise')}
          onPress={() => setPanel({ kind: 'picker' })}
        />
      ) : null}

      {message ? <StatusBanner tone="error" message={message} /> : null}
      {readOnly ? null : <Button variant="dangerSoft" label={t('active.discard')} onPress={confirmDiscard} />}
    </Screen>
  );
}
