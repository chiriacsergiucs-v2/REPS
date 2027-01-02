// The native routine editor (F-010, Task 767; web: apps/web/src/domains/strength/ui/RoutineEditorScreen.tsx): name, day
// and the exercises in order with their sets, repetitions or seconds and rest, saved by one command. A routine changed
// elsewhere is named and never overwritten; one someone else wrote is saved as a personal copy (ADR-042, Question 129).
import {
  addRow,
  changeRow,
  checkRoutineDraft,
  draftChanged,
  draftOf,
  moveRow,
  newRow,
  removeRow,
  routineSaveText,
  type RoutineDraft,
  type RoutineProblem,
  type RoutineRow,
} from '@reps/app-core/routine-editor';
import {
  backendRoutineServer,
  strengthData,
  type Exercise,
  type Routine,
  type RoutineError,
  type RoutineInput,
} from '@reps/domain-strength';
import { t } from '@reps/i18n';
import { tRoutineEditor } from '@reps/i18n/routine-editor';
import { tRoutines } from '@reps/i18n/routines';
import type { Uuid } from '@reps/shared/ids';
import {
  AppText,
  BackControl,
  BottomSheet,
  Button,
  Checkbox,
  ChoiceGroup,
  ErrorCaption,
  Screen,
  StatusBanner,
  Surface,
  TextField,
  useSubmitErrors,
  useTheme,
  type SubmitAttempt,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { ROUTINES_HREF, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { ExercisePicker } from './ExercisePicker.tsx';

/** The routine as read (null for a new one), the form it gave and the form as typed. */
type Form = { routine: Routine | null; loaded: RoutineDraft; draft: RoutineDraft };
type State = Form | 'loading' | 'failed' | 'missing';
type SaveInput = { routineId: Uuid | null; baseRevision: number | null; routine: RoutineInput };

const formOf = (routine: Routine | null): Form => {
  const loaded = draftOf(routine);
  return { routine, loaded, draft: loaded };
};

const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;

const fieldKey = (field: RoutineProblem['field'], row?: string) => (row ? row + field : field);

const back = () => (router.canGoBack() ? router.back() : router.replace(ROUTINES_HREF));

export function RoutineEditorScreen({
  routineId,
  missing = false,
}: {
  /** null = a new routine. */
  routineId: Uuid | null;
  /** The link named no routine. */
  missing?: boolean;
}) {
  const theme = useTheme();
  const { accountId, online } = useJournalContext();
  const [state, setState] = useState<State>(() =>
    missing ? 'missing' : routineId === null ? formOf(null) : 'loading',
  );
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const [problems, setProblems] = useState<RoutineProblem[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [picking, setPicking] = useState(false);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [exercisesFailed, setExercisesFailed] = useState(false);
  const [exercisesAttempt, setExercisesAttempt] = useState(0);
  const [sending, once] = useSingleFlight();
  // A save without an answer may have been applied: it goes again as it was, and the form waits for the answer.
  const [held, setHeld] = useState<SaveInput | null>(null);
  const busy = sending || held !== null;
  const left = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const fieldRef = useSubmitErrors(attempt);
  useConfirmLeave(typeof state === 'object' && draftChanged(state.draft, state.loaded), left);

  const read = useCallback(async (): Promise<Exclude<State, 'loading'>> => {
    const found = await backendRoutineServer.listRoutines();
    if (!found.ok) {
      if (found.error.kind === 'unauthenticated') strengthRoutes.signIn();
      return 'failed';
    }
    const routine = found.value.find((r) => r.id === routineId);
    return routine ? formOf(routine) : 'missing';
  }, [routineId]);

  useEffect(() => {
    if (routineId === null || accountId === null) return;
    let live = true;
    void read().then((next) => live && setState(next));
    return () => {
      live = false;
    };
  }, [read, routineId, accountId]);

  useEffect(() => {
    if (accountId === null) return;
    let live = true;
    void strengthData.listExercises().then((found) => {
      if (!live) return;
      setExercisesFailed(!found.ok);
      if (found.ok) setExercises(found.value);
    });
    return () => {
      live = false;
    };
  }, [accountId, exercisesAttempt]);

  if (accountId === null) return null;

  const title = tRoutineEditor(routineId === null ? 'editor.newTitle' : 'editor.editTitle');
  const heading = (
    <>
      <BackControl label={t('action.back')} onPress={back} />
      <AppText accessibilityRole="header" variant="title">
        {title}
      </AppText>
    </>
  );

  if (typeof state !== 'object') {
    return (
      <Screen scroll>
        {heading}
        {state === 'loading' ? <LoadingLine /> : null}
        {state === 'failed' ? (
          <RetryBlock
            text={tRoutines('routines.loadFailed')}
            onRetry={() => {
              setState('loading');
              void read().then(setState);
            }}
          />
        ) : null}
        {state === 'missing' ? (
          <>
            <AppText color="muted">{tRoutineEditor('editor.notFound')}</AppText>
            <Button variant="secondary" label={tRoutineEditor('editor.back')} onPress={back} />
          </>
        ) : null}
      </Screen>
    );
  }

  const { routine, draft } = state;
  const change = (next: RoutineDraft) => setState({ ...state, draft: next });
  const errorOf = (field: RoutineProblem['field'], row?: string) => {
    const found = problems.find((p) => p.field === field && p.row === row);
    return found ? { errorText: tRoutineEditor(found.message) } : {};
  };

  const save = async (): Promise<void> => {
    setProblem(null);
    setStale(false);
    let input = held;
    if (!input) {
      const checked = checkRoutineDraft(draft);
      if (!checked.ok) {
        setProblems(checked.error);
        const first = checked.error[0];
        return setAttempt({
          messages: checked.error.map((p) => tRoutineEditor(p.message)),
          field: first && fieldKey(first.field, first.row),
        });
      }
      input = { routineId, baseRevision: routine?.revision ?? null, routine: checked.value };
    }
    const sent = input;
    setProblems([]);
    const done = await runWithPending<Routine, RoutineError>(
      pendingKey(accountId, 'strength-save-routine', routineId ?? 'new'),
      sent,
      (operationId) => backendRoutineServer.saveRoutine(sent, { operationId, accountId }),
    );
    const kind = done.ok ? null : done.error.kind;
    if (kind === 'unconfirmed') setHeld(sent);
    else if (kind !== 'offline') setHeld(null);
    if (done.ok) {
      left.current = true;
      // Left meanwhile: nothing moves the screen the person is on now.
      if (mounted.current) back();
      return Alert.alert(tRoutineEditor('editor.saved'));
    }
    if (done.error.kind === 'unauthenticated') return strengthRoutes.signIn();
    setStale(done.error.kind === 'stale_revision');
    setProblem(routineSaveText(done.error));
  };

  /** The person's own choice after a stale answer: the current routine replaces what is typed. */
  const loadCurrent = async () => {
    const next = await read();
    if (next === 'failed') return setProblem(tRoutines('routines.loadFailed'));
    setStale(false);
    setProblem(null);
    setProblems([]);
    setState(next);
  };

  const add = (exercise: Exercise) => {
    const row = newRow(exercise);
    // A created exercise may arrive late: it joins what is typed by then.
    setState((now) => (typeof now === 'object' ? { ...now, draft: addRow(now.draft, row) } : now));
    setPicking(false);
  };

  const say = (text: string) => AccessibilityInfo.announceForAccessibility(text);

  const move = (row: RoutineRow, by: -1 | 1) => {
    const next = moveRow(draft, row.key, by);
    change(next);
    say(
      tRoutineEditor('editor.moved', {
        name: row.exerciseName,
        position: String(next.rows.findIndex((r) => r.key === row.key) + 1),
        total: String(next.rows.length),
      }),
    );
  };

  const remove = (row: RoutineRow) => {
    change(removeRow(draft, row.key));
    say(tRoutineEditor('editor.removed', { name: row.exerciseName }));
  };

  return (
    <Screen scroll>
      {heading}
      {routine !== null && routine.authorId !== accountId ? (
        <StatusBanner message={tRoutineEditor('editor.copyNote')} />
      ) : null}
      <TextField
        ref={fieldRef('name')}
        label={tRoutineEditor('editor.name')}
        value={draft.name}
        editable={!busy}
        onChangeText={(name) => change({ ...draft, name })}
        {...errorOf('name')}
      />
      <ChoiceGroup
        legend={tRoutineEditor('editor.day')}
        value={draft.weekday}
        options={[
          ...DAYS.map((day) => ({ value: String(day), label: tRoutines(`routines.day.${day}`) })),
          { value: '', label: tRoutines('routines.noDay') },
        ]}
        onChange={(weekday) => change({ ...draft, weekday })}
        layout="chips"
        disabled={busy}
      />
      <AppText accessibilityRole="header" size={18}>
        {tRoutineEditor('editor.exercises')}
      </AppText>
      {draft.rows.length === 0 ? <AppText color="muted">{tRoutineEditor('editor.empty')}</AppText> : null}
      {draft.rows.map((row, index) => {
        const named = (action: string) => tRoutineEditor('editor.named', { action, name: row.exerciseName });
        const set = (patch: Partial<RoutineRow>) => change(changeRow(draft, row.key, patch));
        const number = (
          field: RoutineProblem['field'],
          label: string,
          value: string,
          onChangeText: (value: string) => void,
          hint?: string,
        ) => (
          <TextField
            ref={fieldRef(fieldKey(field, row.key))}
            label={label}
            accessibilityLabel={named(label)}
            keyboardType="number-pad"
            value={value}
            editable={!busy}
            onChangeText={onChangeText}
            {...(hint ? { hint } : {})}
            {...errorOf(field, row.key)}
          />
        );
        return (
          <Surface key={row.key} style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
            <AppText accessibilityRole="header">{row.exerciseName}</AppText>
            {number('targetSets', tRoutineEditor('editor.sets'), row.sets, (sets) => set({ sets }))}
            <Checkbox
              label={tRoutineEditor('editor.hold')}
              accessibilityLabel={named(tRoutineEditor('editor.hold'))}
              checked={row.hold}
              disabled={busy}
              onChange={(hold) => set({ hold })}
            />
            {number('repsLow', tRoutineEditor(row.hold ? 'editor.secondsLow' : 'editor.repsLow'), row.low, (low) =>
              set({ low }),
            )}
            {number(
              'repsHigh',
              tRoutineEditor(row.hold ? 'editor.secondsHigh' : 'editor.repsHigh'),
              row.high,
              (high) => set({ high }),
              tRoutineEditor('editor.highHint'),
            )}
            {number(
              'restSeconds',
              tRoutineEditor('editor.rest'),
              row.rest,
              (rest) => set({ rest }),
              tRoutineEditor('editor.restHint'),
            )}
            <Button
              variant="secondary"
              label={tRoutineEditor('editor.moveUp')}
              accessibilityLabel={named(tRoutineEditor('editor.moveUp'))}
              disabled={busy || index === 0}
              onPress={() => move(row, -1)}
            />
            <Button
              variant="secondary"
              label={tRoutineEditor('editor.moveDown')}
              accessibilityLabel={named(tRoutineEditor('editor.moveDown'))}
              disabled={busy || index === draft.rows.length - 1}
              onPress={() => move(row, 1)}
            />
            <Button
              variant="danger"
              label={tRoutineEditor('editor.remove')}
              accessibilityLabel={named(tRoutineEditor('editor.remove'))}
              disabled={busy}
              onPress={() => remove(row)}
            />
          </Surface>
        );
      })}
      {errorOf('lines').errorText ? <ErrorCaption text={errorOf('lines').errorText ?? ''} /> : null}
      <Button
        variant="secondary"
        icon="plus"
        label={tRoutineEditor('editor.addExercise')}
        disabled={busy}
        onPress={() => setPicking(true)}
      />
      {problem ? <StatusBanner tone="error" message={problem} /> : null}
      {stale ? (
        <>
          <AppText>{tRoutineEditor('editor.loadCurrentHint')}</AppText>
          <Button variant="secondary" label={tRoutineEditor('editor.loadCurrent')} onPress={() => once(loadCurrent)} />
        </>
      ) : null}
      <Button label={t('action.save')} disabled={sending} onPress={() => once(save)} />
      <BottomSheet open={picking} title={t('picker.title')} onClose={() => setPicking(false)}>
        <ExercisePicker
          exercises={exercises}
          online={online}
          loadError={
            exercisesFailed ? (
              <RetryBlock
                text={tRoutineEditor('editor.exercisesFailed')}
                onRetry={() => setExercisesAttempt((n) => n + 1)}
              />
            ) : null
          }
          onPick={add}
          onCreated={(exercise) => {
            setExercises((all) => (all.some((e) => e.id === exercise.id) ? all : [...all, exercise]));
            add(exercise);
          }}
          onClose={() => setPicking(false)}
        />
      </BottomSheet>
    </Screen>
  );
}
