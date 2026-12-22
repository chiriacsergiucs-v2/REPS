// SCR-070 Reassign sets (F-054 on F-018; web: apps/web/src/domains/strength/ui/ReassignScreen.tsx): the athlete picks sets
// saved under the wrong exercise, chooses the correct one, sees the change before anything is stored, and confirms. The
// preview names the sessions that carry trainer notes (a count, never the text), read through the athlete's own note
// read; a failed note read blocks the confirm (QG-15). Online only (ADR-010); a retry after a lost answer reuses the
// operation id of the preview.
import { coachingData } from '@reps/domain-coaching';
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
import { AppText, Button, Checkbox, ChoiceGroup, ErrorCaption, Screen } from '@reps/ui-native';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { newCommandId } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { commandText, pluralText, setSummary, shortDate } from './shared.ts';

type Notes = 'loading' | 'failed' | ReadonlyMap<string, number>;
type Stage =
  | { name: 'pick' }
  | { name: 'preview'; preview: ReassignPreview; targetId: Uuid; operationId: OperationId }
  | { name: 'done'; answer: ReassignAnswer; targetId: Uuid };

/** The number of the athlete's trainer notes on each session; null when a read failed. A few reads at a time. */
async function noteCounts(sessionIds: ReadonlyArray<Uuid>): Promise<ReadonlyMap<string, number> | null> {
  const counts = new Map<string, number>();
  for (let i = 0; i < sessionIds.length; i += 6) {
    const read = await Promise.all(
      sessionIds.slice(i, i + 6).map(async (sessionId) => ({
        sessionId,
        found: await coachingData.listSessionNotes({ sessionId }),
      })),
    );
    for (const { sessionId, found } of read) {
      if (!found.ok) return null;
      counts.set(sessionId, found.value.length);
    }
  }
  return counts;
}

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
      <AppText accessibilityRole="header" variant="title">
        {tReassign('strength.reassign.title')}
      </AppText>
      {children}
      <Button variant="secondary" label={t('action.back')} onPress={strengthRoutes.back} />
    </Screen>
  );
}

export function ReassignScreen({ exerciseId }: { exerciseId: Uuid }) {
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
    void noteCounts(previewKey.split(',') as Uuid[])
      .then((counts) => {
        if (live) setNotes(counts ?? 'failed');
      })
      .catch(() => {
        if (live) setNotes('failed');
      });
    return () => {
      live = false;
    };
  }, [previewKey, noteAttempt]);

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
          <>
            <AppText accessibilityRole="header">{tReassign('strength.reassign.notesTitle')}</AppText>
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
          </>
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
        {loaded.status === 'loading' ? (
          <AppText color="muted">{t('state.loading')}</AppText>
        ) : (
          <>
            <AppText accessibilityRole="alert">{readFailureText(loaded.error)}</AppText>
            <Button variant="secondary" label={t('action.retry')} onPress={reload} />
          </>
        )}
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
      setProblem(done.error.kind === 'not_found' ? tReassign('strength.reassign.gone') : commandText(done.error));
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
        <AppText accessibilityRole="header">{tReassign('strength.reassign.previewTitle')}</AppText>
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
        <AppText accessibilityRole="header">{tReassign('strength.reassign.notesTitle')}</AppText>
        {notes === 'loading' ? (
          <AppText color="muted">{t('state.loading')}</AppText>
        ) : notes === 'failed' ? (
          <>
            <AppText accessibilityRole="alert">{tReassign('strength.reassign.notesFailed')}</AppText>
            <Button
              variant="secondary"
              label={t('action.retry')}
              onPress={() => {
                setNotes('loading');
                setNoteAttempt((k) => k + 1);
              }}
            />
          </>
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
        <Button
          variant="secondary"
          label={tReassign('strength.reassign.edit')}
          disabled={busy}
          onPress={() => {
            setProblem(null);
            setStage({ name: 'pick' });
          }}
        />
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
    setStage({ name: 'preview', preview, targetId, operationId: newCommandId() });
  };

  return (
    <Layout>
      {source ? <AppText>{tReassign('strength.reassign.from', { name: source.name })}</AppText> : null}
      {rows.length === 0 ? (
        <AppText color="muted">{tReassign('strength.reassign.noSets')}</AppText>
      ) : (
        <>
          <AppText variant="caption" color="muted">
            {tReassign('strength.reassign.pick')}
          </AppText>
          {rows.map(({ session, set }) => (
            <Checkbox
              key={set.id}
              label={[formatCivilDate(session.sessionDate, 'short'), setSummary(set)].join(' · ')}
              checked={chosen.has(set.id)}
              onChange={(on) => toggle(set.id, on)}
            />
          ))}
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
          {problem ? <ErrorCaption text={problem} /> : null}
          <Button label={tReassign('strength.reassign.preview')} onPress={showPreview} />
        </>
      )}
    </Layout>
  );
}
