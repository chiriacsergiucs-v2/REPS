// The native active workout (F-008 Set logging, F-018, F-019, F-048 Rest timer; web: SCR-021). Every saved set is written to
// the device draft before it shows (T-082); the draft lives in the native device store and survives closing the app (F-019,
// ADR-010), and it is removed only after the server confirms the finish (D-426). An unconfirmed finish freezes the draft
// and offers Retry with the same operation id; discard is refused until an answer. A finish answered `unauthenticated`
// freezes the draft the same way and opens sign-in (SM-3 row 18, D-486). Offline finishing is not built: the draft stays
// on the device and finishing needs the connection (D-317). The rest timer counts from the saved set's own time, so it is
// right after a relaunch too (`restCountdown`, the web's function).
import { t } from '@reps/i18n';
import {
  addSet,
  deleteSet,
  editSet,
  exerciseOrder,
  formatCountdown,
  restCountdown,
  restoreSet,
  strengthData,
  validateDuration,
  validateSet,
  type DraftSet,
  type Equipment,
  type Exercise,
  type Reminder,
  type RestTimer,
  type SetProblem,
  type WorkoutDraft,
} from '@reps/domain-strength';
import type { Uuid } from '@reps/shared/ids';
import { civilDateAt } from '@reps/shared/time';
import { AppText, Button, Checkbox, ListRow, MenuButton, Screen, StatusBanner, TextField } from '@reps/ui-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { newId, pendingKey, runWithPending } from '../../platform/journal.ts';
import { useRestEndHaptic, useScreenAwake } from '../../platform/rest-alerts.ts';
import { FEATURE_F_057 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { PlatesPanel, RenamePanel, ReminderPanel, restoreReminder } from './ExercisePanels.tsx';
import { PreviousSetLabel } from './PreviousSetLabel.tsx';
import { EMPTY, SetFields, toForm, type FormValues } from './SetFields.tsx';
import { commandText, setSummary, shortDate } from './shared.ts';

/** C-ST-02 over the typed name: the exercises of the person, a search and the way to create one (online only). */
function ExercisePicker(props: {
  exercises: Exercise[];
  online: boolean;
  onPick: (exercise: Exercise) => void;
  onCreated: (exercise: Exercise) => void;
  onClose: () => void;
}) {
  const { exercises, online, onPick, onCreated, onClose } = props;
  const { accountId } = useJournalContext();
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const typed = query.trim();
  const matches = exercises.filter((e) => e.name.toLocaleLowerCase().includes(typed.toLocaleLowerCase()));
  const exact = exercises.find((e) => e.name.toLocaleLowerCase() === typed.toLocaleLowerCase());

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
    <View style={{ gap: 8 }}>
      <AppText>{t('picker.title')}</AppText>
      <TextField label={t('picker.search')} value={query} autoCapitalize="none" onChangeText={setQuery} />
      {exercises.length === 0 && typed === '' ? <AppText color="muted">{t('picker.empty')}</AppText> : null}
      {typed !== '' && matches.length === 0 ? <AppText color="muted">{t('picker.noMatch')}</AppText> : null}
      {matches.map((exercise) => (
        <ListRow key={exercise.id} title={exercise.name} onPress={() => onPick(exercise)} />
      ))}
      {typed !== '' && !exact ? (
        <Button variant="secondary" label={t('picker.create', { name: typed })} onPress={() => void create()} />
      ) : null}
      {message ? <StatusBanner tone="error" message={message} /> : null}
      <Button variant="secondary" label={t('action.close')} onPress={onClose} />
    </View>
  );
}

/** F-048: the rest timer setting of one exercise (C-ST-15): on or off and the duration in minutes and seconds. */
function RestTimerPanel(props: {
  exercise: Exercise;
  timer: RestTimer | null;
  onChanged: (timer: RestTimer) => void;
  onClose: () => void;
}) {
  const { exercise, timer, onChanged, onClose } = props;
  const { accountId } = useJournalContext();
  const seconds = timer?.durationSeconds ?? null;
  const [enabled, setEnabled] = useState(timer?.enabled ?? false);
  const [min, setMin] = useState(seconds === null ? '' : String(Math.floor(seconds / 60)));
  const [sec, setSec] = useState(seconds === null ? '' : String(seconds % 60));
  const [error, setError] = useState<string | null>(null);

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
    if (!done.ok) return setError(commandText(done.error));
    onChanged(done.value);
    onClose();
  };

  return (
    <View style={{ gap: 8 }}>
      <AppText>{t('timer.title', { exercise: exercise.name })}</AppText>
      <Checkbox label={t('timer.enable')} checked={enabled} onChange={setEnabled} />
      <AppText variant="caption" color="muted">
        {t('timer.duration')}
      </AppText>
      <TextField label={t('timer.minutes')} value={min} keyboardType="number-pad" onChangeText={setMin} />
      <TextField label={t('timer.seconds')} value={sec} keyboardType="number-pad" onChangeText={setSec} />
      {error ? <StatusBanner tone="error" message={error} /> : null}
      <Button label={t('action.save')} onPress={() => void save()} />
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
  | null;

export function ActiveWorkoutScreen() {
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
  const chooseSeq = useRef(0); // only the latest choice's prefill answer fills the form (Task 793)
  const [problems, setProblems] = useState<SetProblem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [undo, setUndo] = useState<DraftSet | null>(null);
  const [tick, setTick] = useState(() => now());
  const [resumed, setResumed] = useState(false);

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
    void strengthData.listExercises().then((r) => live && r.ok && setExercises(r.value));
    void strengthData.restTimers().then((r) => live && r.ok && setTimers(r.value));
    void strengthData.reminders().then((r) => live && r.ok && setReminders(r.value));
    void strengthData.equipment().then((r) => live && r.ok && setEquipment(r.value));
    return () => {
      live = false;
    };
  }, [accountId]);

  const run = draft !== null && typeof draft === 'object' ? draft.restTimerRun : null;
  useEffect(() => {
    if (!run) return;
    const id = setInterval(() => setTick(now()), 1000);
    return () => clearInterval(id);
  }, [run, now]);

  // AC-F048-05 (Question 762): the screen stays awake only while the countdown runs, and the rest end gives one haptic
  // while the app is in the foreground. Both hooks run before the early returns below, as the hook rules require.
  const runCountdown = run
    ? restCountdown({ startedAt: run.startedAt, durationSeconds: run.durationSeconds, now: tick })
    : null;
  useScreenAwake(runCountdown !== null && !runCountdown.done);
  useRestEndHaptic(
    run && runCountdown?.done ? Date.parse(run.startedAt) + run.durationSeconds * 1000 : null,
    Date.parse(tick),
  );

  const persist = useCallback(async (next: WorkoutDraft): Promise<boolean> => {
    const stored = await strengthData.saveDraft(next);
    if (!stored.ok) {
      setMessage(t('active.storageFailed'));
      return false;
    }
    setDraft(next);
    return true;
  }, []);

  if (accountId === null) return null;
  if (draft === 'loading')
    return (
      <Screen>
        <AppText color="muted">{t('state.loading')}</AppText>
      </Screen>
    );
  if (draft === 'unreadable') {
    return (
      <Screen>
        <AppText variant="title">{t('active.title')}</AppText>
        <StatusBanner tone="error" message={t('workouts.draftUnreadable')} />
      </Screen>
    );
  }
  if (draft === null)
    return (
      <Screen>
        <AppText color="muted">{t('state.loading')}</AppText>
      </Screen>
    );
  const active = draft;
  const frozen = active.status === 'unconfirmed';

  const choose = async (exercise: Exercise) => {
    setPanel(null);
    setCurrent({ id: exercise.id, name: exercise.name });
    setProblems([]);
    const seq = ++chooseSeq.current;
    const prefill = await strengthData.resumePrefill(exercise.id, active);
    if (chooseSeq.current !== seq) return;
    if (!prefill) {
      setForm(EMPTY);
      return setPrefillHint(null);
    }
    setForm(toForm(prefill));
    setPrefillHint(
      prefill.from.kind === 'previous_session'
        ? t('active.prefillFrom', { date: shortDate(prefill.from.sessionDate, civilDateAt(now(), zone)) })
        : null,
    );
  };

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
    if (timer?.enabled && timer.durationSeconds) {
      next = {
        ...next,
        restTimerRun: { exerciseId: current.id, startedAt: savedAt, durationSeconds: timer.durationSeconds },
      };
    }
    if (!(await persist(next))) return;
    setMessage(null);
    setPrefillHint(null);
    setUndo(null);
  };

  const removeSet = async (set: DraftSet) => {
    if (!(await persist(deleteSet(active, set.id)))) return;
    setUndo(set);
  };

  const restore = async (set: DraftSet) => {
    const found = await strengthData.loadDraft(accountId);
    if (found.ok && found.value) await persist(restoreSet(found.value, set));
    setUndo(null);
  };

  const finish = async () => {
    if (active.sets.length === 0) return setMessage(t('active.finishNeedsSet'));
    setBusy(true);
    const outcome = await strengthData.finishDraft(active, { now: now(), online });
    setBusy(false);
    switch (outcome.kind) {
      case 'finished':
      case 'already_confirmed':
        return strengthRoutes.afterFinish();
      case 'offline':
        return setMessage(t('active.offlineFinish'));
      case 'unconfirmed':
        setDraft(outcome.draft);
        return setMessage(t('active.unconfirmed'));
      case 'unauthenticated':
        setDraft(outcome.draft);
        return strengthRoutes.signIn();
      case 'rejected':
        setDraft(outcome.draft);
        return setMessage(t(outcome.error.kind === 'consent_required' ? 'consent.required' : 'active.rejected'));
      case 'storage_unavailable':
        return setMessage(t('active.storageFailed'));
    }
  };

  const discard = async () => {
    const done = await strengthData.discardDraft(active);
    if (!done.ok)
      return setMessage(
        done.error.kind === 'unconfirmed' ? t('active.unconfirmedNoDiscard') : t('active.storageFailed'),
      );
    strengthRoutes.afterFinish();
  };

  const confirmDiscard = () =>
    Alert.alert(t('active.discard'), t('active.discardConfirm'), [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('active.discard'), style: 'destructive', onPress: () => void discard() },
    ]);

  const countdown = runCountdown;
  const exerciseOf = (id: Uuid, name: string): Exercise =>
    exercises.find((e) => e.id === id) ?? { id, name, revision: 1 };

  return (
    <Screen scroll>
      <AppText variant="title">{t('active.title')}</AppText>
      {frozen ? <StatusBanner message={t('workouts.unconfirmedCard')} /> : null}
      {frozen ? <AppText>{t('active.unconfirmedReadOnly')}</AppText> : null}
      {resumed ? <StatusBanner message={t('active.resumed')} /> : null}

      {countdown && run ? (
        <View accessibilityRole="timer" style={{ gap: 8 }}>
          <AppText accessibilityLiveRegion={countdown.done ? 'polite' : 'none'}>
            {countdown.done
              ? t('timer.done')
              : t('timer.running', { time: formatCountdown(countdown.remainingSeconds) })}
          </AppText>
          <Button
            variant="secondary"
            label={t('timer.stop')}
            onPress={() => void persist({ ...active, restTimerRun: null })}
          />
        </View>
      ) : null}

      {exerciseOrder(active).map(({ exerciseId, exerciseName }) => {
        const exercise = exerciseOf(exerciseId, exerciseName);
        const reminder = reminders.find((r) => r.exerciseId === exerciseId && r.deletedAt === null);
        return (
          <View key={exerciseId} style={{ gap: 8 }}>
            <AppText>{exercise.name}</AppText>
            {reminder ? <AppText color="muted">{t('reminder.cue', { text: reminder.body })}</AppText> : null}
            {reminder ? (
              <AppText variant="caption" color="muted">
                {t('reminder.private')}
              </AppText>
            ) : null}
            {active.sets
              .filter((s) => s.exerciseId === exerciseId)
              .map((s, index) => (
                <ListRow
                  key={s.id}
                  title={setSummary(s)}
                  trailing={
                    frozen ? undefined : (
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
                            onPress: () => setPanel({ kind: 'edit', set: s, values: toForm(s), problems: [] }),
                          },
                          { label: t('active.deleteSet'), tone: 'danger', onPress: () => void removeSet(s) },
                        ]}
                      />
                    )
                  }
                />
              ))}
            {frozen ? null : (
              <View style={{ gap: 8 }}>
                {current?.id !== exerciseId ? (
                  <Button
                    variant="secondary"
                    label={t('active.addSet')}
                    accessibilityLabel={t('a11y.itemAction', { action: t('active.addSet'), item: exercise.name })}
                    onPress={() => void choose(exercise)}
                  />
                ) : null}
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
              </View>
            )}
          </View>
        );
      })}

      {undo ? (
        <ListRow
          title={t('active.setDeleted')}
          trailing={<Button variant="secondary" label={t('action.undoDelete')} onPress={() => void restore(undo)} />}
        />
      ) : null}

      {!frozen && panel?.kind === 'edit' ? (
        <View style={{ gap: 8 }}>
          <AppText>{t('active.editSet')}</AppText>
          <SetFields
            values={panel.values}
            problems={panel.problems}
            onChange={(values) => setPanel({ ...panel, values })}
          />
          <Button
            label={t('action.saveChanges')}
            onPress={() => {
              const valid = validateSet(panel.values);
              if (!valid.ok) return setPanel({ ...panel, problems: valid.error });
              void persist(editSet(active, panel.set.id, valid.value)).then((saved) => saved && setPanel(null));
            }}
          />
          <Button variant="secondary" label={t('action.cancel')} onPress={() => setPanel(null)} />
        </View>
      ) : null}

      {!frozen && current ? (
        <View style={{ gap: 8 }}>
          <AppText accessibilityRole="header" accessibilityLabel={t('active.setForm', { exercise: current.name })}>
            {current.name}
          </AppText>
          {FEATURE_F_057 ? <PreviousSetLabel exerciseId={current.id} today={civilDateAt(now(), zone)} /> : null}
          <SetFields values={form} problems={problems} onChange={setForm} hint={prefillHint ?? undefined} />
          <Button label={t('active.saveSet')} onPress={() => void saveSet()} />
          <Button variant="secondary" label={t('active.plates')} onPress={() => setPanel({ kind: 'plates' })} />
        </View>
      ) : null}

      {!frozen && panel?.kind === 'picker' ? (
        <ExercisePicker
          exercises={exercises}
          online={online}
          onPick={(exercise) => void choose(exercise)}
          onCreated={(exercise) => {
            setExercises((all) => (all.some((e) => e.id === exercise.id) ? all : [...all, exercise]));
            void choose(exercise);
          }}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {!frozen && panel?.kind === 'timer' ? (
        <RestTimerPanel
          exercise={panel.exercise}
          timer={timers.find((x) => x.exerciseId === panel.exercise.id) ?? null}
          onChanged={(timer) => setTimers((all) => [...all.filter((x) => x.exerciseId !== timer.exerciseId), timer])}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {!frozen && panel?.kind === 'reminder' ? (
        <ReminderPanel
          exercise={panel.exercise}
          reminder={reminders.find((r) => r.exerciseId === panel.exercise.id) ?? null}
          onChanged={(reminder) =>
            setReminders((all) => [...all.filter((r) => r.exerciseId !== reminder.exerciseId), reminder])
          }
          onRemoved={setRemovedReminder}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {!frozen && panel?.kind === 'rename' ? (
        <RenamePanel
          exercise={panel.exercise}
          onRenamed={(renamed) => {
            setExercises((all) => all.map((e) => (e.id === renamed.id ? renamed : e)));
            void persist({
              ...active,
              sets: active.sets.map((x) => (x.exerciseId === renamed.id ? { ...x, exerciseName: renamed.name } : x)),
            });
            if (current?.id === renamed.id) setCurrent({ id: renamed.id, name: renamed.name });
            setPanel(null);
          }}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {!frozen && panel?.kind === 'plates' ? (
        <PlatesPanel
          equipment={equipment}
          initialTarget={{ value: form.load, unit: form.unit }}
          onSaved={setEquipment}
          onClose={() => setPanel(null)}
        />
      ) : null}
      {removedReminder ? (
        <ListRow
          title={t('reminder.removed')}
          trailing={
            <Button
              variant="secondary"
              label={t('action.undoDelete')}
              onPress={() => {
                if (undoingReminder.current) return;
                undoingReminder.current = true;
                void restoreReminder(accountId, removedReminder).then((back) => {
                  undoingReminder.current = false;
                  if (!back.ok) return setMessage(commandText(back.error));
                  setReminders((all) => [...all.filter((r) => r.exerciseId !== back.value.exerciseId), back.value]);
                  setRemovedReminder(null);
                });
              }}
            />
          }
        />
      ) : null}
      {!frozen && panel === null ? (
        <Button variant="secondary" label={t('active.addExercise')} onPress={() => setPanel({ kind: 'picker' })} />
      ) : null}

      {message ? <StatusBanner tone="error" message={message} /> : null}
      {active.sets.length === 0 ? <AppText color="muted">{t('active.finishNeedsSet')}</AppText> : null}
      <Button
        label={frozen ? t('action.retry') : t('active.finish')}
        disabled={busy || active.sets.length === 0}
        onPress={() => void finish()}
      />
      {frozen ? null : <Button variant="secondary" label={t('active.discard')} onPress={confirmDiscard} />}
    </Screen>
  );
}
