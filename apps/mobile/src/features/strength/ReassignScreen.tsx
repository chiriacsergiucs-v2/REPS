// SCR-070 Reassign sets (F-054 on F-018; web: apps/web/src/domains/strength/ui/ReassignScreen.tsx): the athlete picks sets
// saved under the wrong exercise, chooses the correct one, sees the change before anything is stored, and confirms. The
// preview names the sessions that carry trainer notes (a count, never the text), read through the athlete's own note
// read; a failed note read blocks the confirm (QG-15). Online only (ADR-010); a retry after a lost answer reuses the
// operation id of the preview.
import {
  exerciseSetRows,
  previewReassign,
  strengthData,
  type ReassignAnswer,
  type ReassignPreview,
} from '@reps/domain-strength';
import { formatCivilDate, t } from '@reps/i18n';
import { tReassign } from '@reps/i18n/reassign';
import type { OperationId, Uuid } from '@reps/shared/ids';
import {
  AppText,
  BackControl,
  Button,
  Card,
  Checkbox,
  ChoiceGroup,
  ErrorCaption,
  Screen,
  TextButton,
  useAnnounce,
  useTheme,
} from '@reps/ui-native';
import { router, usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { newOperationId } from '../../platform/commands.ts';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { commandText, pluralText, setSummary, shortDate } from './shared.ts';
import { LoadingLine } from '../ui.tsx';
import { RetryBlock } from '../RetryBlock.tsx';

type Notes = 'loading' | 'failed' | ReadonlyMap<string, number>;
type Stage =
  | { name: 'pick' }
  | { name: 'preview'; preview: ReassignPreview; targetId: Uuid; operationId: OperationId }
  | { name: 'done'; answer: ReassignAnswer; targetId: Uuid };

/** Only the sessions that hold this exercise, and the exercises; the first failed read is the error. */
async function readExercise(exerciseId: Uuid) {
  const [sessions, exercises] = await Promise.all([
    strengthData.listExerciseSessions(exerciseId),
    strengthData.listExercises(),
  ]);
  if (!sessions.ok) return sessions;
  if (!exercises.ok) return exercises;
  return { ok: true as const, value: { sessions: sessions.value, exercises: exercises.value } };
}

function Layout({ children }: { children: ReactNode }) {
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
      <AppText accessibilityRole="header" variant="title">
        {tReassign('strength.reassign.title')}
      </AppText>
      {children}
    </Screen>
  );
}

export function ReassignScreen({
  exerciseId,
  sessionNoteCounts,
}: {
  exerciseId: Uuid;
  /** The trainer notes per session, from coaching through the route (strength imports no coaching). */
  sessionNoteCounts: (sessionIds: ReadonlyArray<Uuid>) => Promise<ReadonlyMap<string, number> | null>;
}) {
  const theme = useTheme();
  const { accountId, online, today } = useJournalContext();
  const [loaded, reload] = useLoad(() => readExercise(exerciseId), {
    key: accountId === null ? null : `${accountId}|reassign|${exerciseId}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [chosen, setChosen] = useState<ReadonlySet<Uuid>>(new Set());
  const [targetId, setTargetId] = useState<Uuid | null>(null);
  const [stage, setStage] = useState<Stage>({ name: 'pick' });
  const [problem, setProblem] = useState<string | null>(null);
  const [notes, setNotes] = useState<Notes>('loading');
  const [noteAttempt, setNoteAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  const previewKey = stage.name === 'preview' ? stage.preview.sessions.map((s) => s.id).join(',') : '';
  useEffect(() => {
    if (previewKey === '') return;
    let live = true;
    void sessionNoteCounts(previewKey.split(',') as Uuid[])
      .then((counts) => {
        if (live) setNotes(counts ?? 'failed');
      })
      .catch(() => {
        if (live) setNotes('failed');
      });
    return () => {
      live = false;
    };
  }, [sessionNoteCounts, previewKey, noteAttempt]);

  useAnnounce(busy ? tReassign('strength.reassign.sending') : null);

  const toPick = () => {
    if (sending.current) return;
    setProblem(null);
    setStage({ name: 'pick' });
  };
  // Android back on the preview returns to the selection; while the change is being sent it does nothing.
  usePreventRemove(stage.name === 'preview', toPick);

  if (accountId === null) return null;

  // The done answer stands on its own: a later read of the old exercise does not replace it.
  if (stage.name === 'done') {
    const flagged = stage.answer.sessionsWithNotes;
    return (
      <Layout>
        <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
          {pluralText(
            tReassign('strength.reassign.done', { n: String(stage.answer.changedSetCount) }),
            stage.answer.changedSetCount,
          )}
        </AppText>
        {flagged.length > 0 ? (
          <Card title={tReassign('strength.reassign.notesTitle')}>
            {flagged.map((s) => (
              <AppText key={s.sessionId}>
                {pluralText(
                  tReassign('strength.reassign.notesItem', {
                    date: shortDate(s.sessionDate, today),
                    n: String(s.noteCount),
                  }),
                  s.noteCount,
                )}
              </AppText>
            ))}
          </Card>
        ) : null}
        <Button
          label={tReassign('strength.reassign.toHistory')}
          onPress={() =>
            router.replace({ pathname: '/strength/exercise/[exerciseId]', params: { exerciseId: stage.targetId } })
          }
        />
      </Layout>
    );
  }

  if (loaded.status !== 'ready') {
    return (
      <Layout>
        {loaded.status === 'loading' ? <LoadingLine /> : <RetryBlock error={loaded.error} onRetry={reload} />}
      </Layout>
    );
  }

  const { sessions, exercises } = loaded.value;
  const source = exercises.find((e) => e.id === exerciseId);
  const nameOf = (id: Uuid): string => exercises.find((e) => e.id === id)?.name ?? '';

  if (stage.name === 'preview') {
    const { preview } = stage;
    const n = preview.moving.length;
    const flagged =
      notes === 'loading' || notes === 'failed' ? [] : preview.sessions.filter((s) => (notes.get(s.id) ?? 0) > 0);
    const confirm = async () => {
      if (sending.current) return;
      sending.current = true;
      setBusy(true);
      setProblem(null);
      const done = await strengthData.reassignSets(
        { setIds: preview.moving.map((r) => r.set.id), exerciseId: stage.targetId },
        { operationId: stage.operationId, accountId },
      );
      sending.current = false;
      setBusy(false);
      if (done.ok) return setStage({ name: 'done', answer: done.value, targetId: stage.targetId });
      setProblem(done.error.kind === 'not_found' ? t('strength.reassign.goneApp') : commandText(done.error));
    };
    const blocked = !online
      ? t('error.offlineWrite')
      : notes === 'loading'
        ? tReassign('strength.reassign.notesChecking')
        : notes === 'failed'
          ? tReassign('strength.reassign.notesFailed')
          : null;
    return (
      <Layout>
        <Card title={tReassign('strength.reassign.previewTitle')}>
          <AppText>
            {pluralText(
              tReassign('strength.reassign.summary', {
                n: String(n),
                from: source?.name ?? '',
                to: nameOf(stage.targetId),
              }),
              n,
            )}
          </AppText>
          <AppText>{tReassign('strength.reassign.unchanged')}</AppText>
          {preview.alreadyOnTarget > 0 ? (
            <AppText>
              {pluralText(
                tReassign('strength.reassign.already', { n: String(preview.alreadyOnTarget) }),
                preview.alreadyOnTarget,
              )}
            </AppText>
          ) : null}
          {preview.moving.map(({ session, set }) => (
            <AppText key={set.id}>{[shortDate(session.sessionDate, today), setSummary(set)].join(' · ')}</AppText>
          ))}
        </Card>
        <Card title={tReassign('strength.reassign.notesTitle')}>
          {notes === 'loading' ? (
            <LoadingLine />
          ) : notes === 'failed' ? (
            <RetryBlock
              text={tReassign('strength.reassign.notesFailed')}
              onRetry={() => {
                setNotes('loading');
                setNoteAttempt((k) => k + 1);
              }}
            />
          ) : flagged.length === 0 ? (
            <AppText>{tReassign('strength.reassign.notesNone')}</AppText>
          ) : (
            <>
              <AppText>{tReassign('strength.reassign.notesIntro')}</AppText>
              {flagged.map((s) => {
                const count = notes.get(s.id) ?? 0;
                return (
                  <AppText key={s.id}>
                    {pluralText(
                      tReassign('strength.reassign.notesItem', {
                        date: shortDate(s.sessionDate, today),
                        n: String(count),
                      }),
                      count,
                    )}
                  </AppText>
                );
              })}
            </>
          )}
        </Card>
        {problem ? <ErrorCaption text={problem} /> : null}
        {blocked ? (
          <AppText variant="caption" color="muted">
            {blocked}
          </AppText>
        ) : null}
        <Button
          label={tReassign('strength.reassign.confirm')}
          disabled={busy || blocked !== null}
          onPress={() => void confirm()}
        />
        {busy ? (
          <AppText variant="caption" color="muted">
            {tReassign('strength.reassign.sending')}
          </AppText>
        ) : null}
        <TextButton tone="link" label={tReassign('strength.reassign.edit')} disabled={busy} onPress={toPick} />
      </Layout>
    );
  }

  const rows = exerciseSetRows(sessions, exerciseId);
  const toggle = (id: Uuid, on: boolean) => {
    setProblem(null);
    setChosen((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  };
  const showPreview = () => {
    if (chosen.size === 0) return setProblem(tReassign('strength.reassign.noneSelected'));
    if (!targetId) return setProblem(tReassign('strength.reassign.noTarget'));
    const preview = previewReassign({ sessions, setIds: chosen, targetExerciseId: targetId });
    if (preview.moving.length === 0) return setProblem(tReassign('strength.reassign.nothingToMove'));
    setProblem(null);
    setNotes('loading');
    setStage({ name: 'preview', preview, targetId, operationId: newOperationId() });
  };

  const from = source ? <AppText>{tReassign('strength.reassign.from', { name: source.name })}</AppText> : null;
  if (rows.length === 0) {
    return (
      <Layout>
        {from}
        <AppText color="muted">{tReassign('strength.reassign.noSets')}</AppText>
      </Layout>
    );
  }
  // A FlatList, so a long set history is drawn a window at a time. Header and footer are elements, not components.
  return (
    <Screen>
      <FlatList
        data={rows}
        keyExtractor={({ set }) => set.id}
        extraData={chosen}
        contentContainerStyle={{ gap: theme.spacing.space4 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: theme.spacing.space4 }}>
            <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
            <AppText accessibilityRole="header" variant="title">
              {tReassign('strength.reassign.title')}
            </AppText>
            {from}
            <AppText variant="caption" color="muted">
              {tReassign('strength.reassign.pick')}
            </AppText>
          </View>
        }
        renderItem={({ item: { session, set } }) => (
          <Checkbox
            label={[formatCivilDate(session.sessionDate, 'short'), setSummary(set)].join(' · ')}
            checked={chosen.has(set.id)}
            onChange={(on) => toggle(set.id, on)}
          />
        )}
        ListFooterComponent={
          <View style={{ gap: theme.spacing.space4 }}>
            <Card>
              <ChoiceGroup<Uuid>
                legend={tReassign('strength.reassign.target')}
                layout="stack"
                value={targetId}
                options={exercises.filter((e) => e.id !== exerciseId).map((e) => ({ value: e.id, label: e.name }))}
                onChange={(v) => {
                  setProblem(null);
                  setTargetId(v);
                }}
              />
            </Card>
            {problem ? <ErrorCaption text={problem} /> : null}
            <Button label={tReassign('strength.reassign.preview')} onPress={showPreview} />
          </View>
        }
      />
    </Screen>
  );
}
