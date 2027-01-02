// Personal routines (F-010, Task 767; web: apps/web/src/domains/strength/ui/RoutinesScreen.tsx): the athlete's routines
// with their day and each exercise's sets, repetitions or seconds and rest, and their deletion. Each opens in the editor,
// and so does a new one. A delete keeps its operation id across an unconfirmed answer (BR-019).
import { draftRoutineOf } from '@reps/app-core/strength';
import { useStartWorkout } from './useStartWorkout.tsx';
import { backendRoutineServer, type Routine, type RoutineError, type RoutineLine } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import { tRoutines } from '@reps/i18n/routines';
import {
  AppText,
  BackControl,
  Button,
  ConfirmDialog,
  ErrorCaption,
  List,
  ListRow,
  Screen,
  Surface,
  useTheme,
  StatusBanner,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { FEATURE_F_066 } from '../feature-constants.ts';
import { routineEditorHref, STARTER_ROUTINE_HREF, strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { commandText } from './shared.ts';

const lineText = ({ targetSets, repsLow, repsHigh, restSeconds, hold }: RoutineLine): string =>
  [
    tRoutines(hold ? 'routines.holdLine' : 'routines.line', {
      sets: String(targetSets),
      reps: repsLow === repsHigh ? String(repsLow) : `${repsLow}–${repsHigh}`,
    }),
    restSeconds === null ? null : tRoutines('routines.rest', { seconds: String(restSeconds) }),
  ]
    .filter(Boolean)
    .join(' · ');

export function RoutinesScreen() {
  const theme = useTheme();
  const { accountId } = useJournalContext();
  const [startProblem, setStartProblem] = useState<string | null>(null);
  const [start, resumeDialog] = useStartWorkout(setStartProblem);
  const [routines, reload] = useLoad(() => backendRoutineServer.listRoutines(), {
    key: accountId === null ? null : `${accountId}|routines`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [asked, setAsked] = useState<Routine | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [busy, once] = useSingleFlight();
  if (accountId === null) return null;

  const remove = async (routine: Routine): Promise<void> => {
    setProblem(null);
    setStatus('');
    const input = { routineId: routine.id, baseRevision: routine.revision };
    const done = await runWithPending<Pick<Routine, 'id' | 'revision'>, RoutineError>(
      pendingKey(accountId, 'strength-delete-routine', routine.id),
      input,
      (operationId) => backendRoutineServer.deleteRoutine(input, { operationId, accountId }),
    );
    if (done.ok) {
      reload();
      return setStatus(tRoutines('routines.deleted'));
    }
    const { error } = done;
    if (error.kind === 'unauthenticated') return strengthRoutes.signIn();
    if (error.kind === 'stale_revision' || error.kind === 'not_found') {
      reload();
      return setProblem(tRoutines('routines.stale'));
    }
    setProblem(commandText(error));
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
      <AppText accessibilityRole="header" variant="title">
        {tRoutines('routines.title')}
      </AppText>
      <Button icon="plus" label={tRoutines('routines.new')} onPress={() => router.push(routineEditorHref(null))} />
      {FEATURE_F_066 ? (
        <Button
          variant="secondary"
          label={tRoutines('routines.openLink')}
          onPress={() => router.push(STARTER_ROUTINE_HREF)}
        />
      ) : null}
      {problem ? <ErrorCaption text={problem} /> : null}
      <AppText accessibilityLiveRegion="polite">{status}</AppText>
      {routines.status === 'loading' ? <LoadingLine /> : null}
      {routines.status === 'error' ? <RetryBlock text={tRoutines('routines.loadFailed')} onRetry={reload} /> : null}
      {startProblem ? <StatusBanner tone="error" message={startProblem} /> : null}
      {routines.status === 'ready' && routines.value.length === 0 ? (
        <AppText color="muted">{tRoutines('routines.empty')}</AppText>
      ) : null}
      {routines.status === 'ready'
        ? routines.value.map((routine) => (
            <Surface key={routine.id} style={{ gap: theme.spacing.space2, padding: theme.spacing.space6 }}>
              <AppText accessibilityRole="header">{routine.name}</AppText>
              <AppText color="muted">
                {routine.weekday === null ? tRoutines('routines.noDay') : tRoutines(`routines.day.${routine.weekday}`)}
              </AppText>
              <List plain>
                {routine.lines.map((line, index) => (
                  <ListRow key={index} title={line.exerciseName} subtitle={lineText(line)} />
                ))}
              </List>
              <Button
                variant="secondary"
                label={tRoutines('routines.start')}
                accessibilityLabel={tRoutines('routines.startNamed', { name: routine.name })}
                onPress={() => void start(draftRoutineOf(routine))}
              />
              <Button
                variant="secondary"
                label={tRoutines('routines.edit')}
                accessibilityLabel={tRoutines('routines.editNamed', { name: routine.name })}
                onPress={() => router.push(routineEditorHref(routine.id))}
              />
              <Button
                variant="danger"
                label={tRoutines('routines.delete')}
                accessibilityLabel={tRoutines('routines.deleteNamed', { name: routine.name })}
                disabled={busy}
                onPress={() => setAsked(routine)}
              />
            </Surface>
          ))
        : null}
      <ConfirmDialog
        open={asked !== null}
        title={tRoutines('routines.deleteTitle')}
        {...(asked ? { body: asked.name } : {})}
        confirmLabel={tRoutines('routines.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setAsked(null);
          if (asked) once(() => remove(asked));
        }}
        onCancel={() => setAsked(null)}
      />
      {resumeDialog}
    </Screen>
  );
}
