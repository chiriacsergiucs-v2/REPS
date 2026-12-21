// SCR-070 Reassign sets (Task 245; F-054; screens.md): the client picks sets saved under the wrong exercise, chooses the
// correct exercise, sees the change before anything is stored, and confirms. The command (C-ST-34) changes only the
// exercise reference of the named sets and the revision of each changed session; the preview is the chosen sets
// themselves plus the sessions that carry trainer notes (a count, never the text), which the shell reads through the
// client's own note read. Owner-only, online-first (ADR-010): a lost answer is retried with the same operation id.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { formatCivilDate, t } from '@reps/i18n';
import { newOperationId, type CommandError } from '@reps/backend';
import type { OperationId, Uuid } from '@reps/shared/ids';
import { civilDateAt, type CivilDate } from '@reps/shared/time';
import { tReassign } from '@reps/i18n/reassign';
import { Button, Checkbox, ChoiceGroup, EmptyState, LoadingState } from '../../../ui-kit/index.ts';
import {
  previewReassign,
  type Exercise,
  type PerformedSet,
  type ReassignPreview,
  type StrengthError,
  type WorkoutSession,
} from '@reps/domain-strength/model';
import type { ReassignAnswer } from '@reps/domain-strength/data';
import { commandText, pluralText, Problem, setSummary, shortDate, type StrengthContext } from './shared.tsx';

type Loaded = { sessions: WorkoutSession[]; exercises: Exercise[] };
type Notes = 'loading' | 'failed' | ReadonlyMap<string, number>;
type Stage =
  | { name: 'pick' }
  | { name: 'preview'; preview: ReassignPreview; targetId: Uuid; operationId: OperationId }
  | { name: 'done'; answer: ReassignAnswer; targetId: Uuid };

export function ReassignScreen({ ctx, exerciseId }: { ctx: StrengthContext; exerciseId: Uuid }): ReactElement {
  const { data, nav, now, zone, sessionEnded, online, accountId, sessionNoteCounts } = ctx;
  const [loaded, setLoaded] = useState<Loaded | 'loading' | 'failed' | 'truncated'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [chosen, setChosen] = useState<ReadonlySet<Uuid>>(new Set());
  const [targetId, setTargetId] = useState<Uuid | null>(null);
  const [stage, setStage] = useState<Stage>({ name: 'pick' });
  const [problem, setProblem] = useState<string | null>(null);
  const [notes, setNotes] = useState<Notes>('loading');
  const [noteAttempt, setNoteAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const sending = useRef(false);
  const today = civilDateAt(now(), zone);

  useEffect(() => {
    let live = true;
    // Task 782: only the sessions that hold this exercise, with its sets (the only sets the screen offers to move).
    void Promise.all([data.listExerciseSessions(exerciseId), data.listExercises()]).then(([sessions, exercises]) => {
      if (!live) return;
      if (sessions.ok && exercises.ok) return setLoaded({ sessions: sessions.value, exercises: exercises.value });
      const refused = [sessions, exercises].some((r) => !r.ok && r.error.kind === 'unauthenticated');
      if (refused) sessionEnded();
      else setLoaded([sessions, exercises].some((r) => !r.ok && r.error.kind === 'truncated') ? 'truncated' : 'failed');
    });
    return () => {
      live = false;
    };
  }, [data, exerciseId, sessionEnded, attempt]);

  // The sessions of a preview that carry trainer notes (named before the confirm). Without the notes feature there are
  // none to name; a failed read blocks the confirm rather than hiding a possible note (QG-15).
  const previewSessions = stage.name === 'preview' ? stage.preview.sessions.map((s) => s.id) : null;
  const previewKey = previewSessions?.join(',') ?? '';
  useEffect(() => {
    if (!previewSessions) return;
    let live = true;
    const found = sessionNoteCounts ? sessionNoteCounts(previewSessions) : Promise.resolve(new Map<string, number>());
    void found
      .then((counts) => {
        if (live) setNotes(counts ?? 'failed');
      })
      .catch(() => {
        if (live) setNotes('failed');
      });
    return () => {
      live = false;
    };
    // `previewSessions` is derived from `previewKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey, sessionNoteCounts, noteAttempt]);

  useEffect(() => {
    heading.current?.focus();
  }, [stage.name]);

  const title = (
    <h1 ref={heading} tabIndex={-1} className="screen__title">
      {tReassign('strength.reassign.title')}
    </h1>
  );

  if (loaded === 'loading') return <LoadingState rows={3} />;
  if (loaded === 'failed' || loaded === 'truncated') {
    return (
      <section className="strength strength__reassign">
        {title}
        <p role="alert">{t(loaded === 'truncated' ? 'state.truncated' : 'error.generic')}</p>
        <Button
          variant="secondary"
          onPress={() => {
            setLoaded('loading');
            setAttempt((n) => n + 1);
          }}
        >
          {t('action.retry')}
        </Button>
      </section>
    );
  }

  const { sessions, exercises } = loaded;
  const source = exercises.find((e) => e.id === exerciseId);
  const rows = sessions
    .filter((s) => s.deletedAt === null)
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))
    .flatMap((session) =>
      session.sets
        .filter((set) => set.exerciseId === exerciseId)
        .sort((a, b) => a.position - b.position)
        .map((set) => ({ session, set })),
    );
  const nameOf = (id: Uuid): string => exercises.find((e) => e.id === id)?.name ?? '';

  if (stage.name === 'done') {
    const flagged = stage.answer.sessionsWithNotes;
    return (
      <section className="strength strength__reassign">
        {title}
        <p role="status">
          {pluralText(
            tReassign('strength.reassign.done', { n: String(stage.answer.changedSetCount) }),
            stage.answer.changedSetCount,
          )}
        </p>
        {flagged.length > 0 ? (
          <>
            <h2>{tReassign('strength.reassign.notesTitle')}</h2>
            <ul>
              {flagged.map((s) => (
                <li key={s.sessionId}>
                  {pluralText(
                    tReassign('strength.reassign.notesItem', {
                      date: shortDate(s.sessionDate, today),
                      n: String(s.noteCount),
                    }),
                    s.noteCount,
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <a className="link" href={nav.href(nav.exerciseHistory ? nav.exerciseHistory(stage.targetId) : nav.workouts)}>
          {tReassign(nav.exerciseHistory ? 'strength.reassign.toHistory' : 'strength.reassign.toWorkouts')}
        </a>
      </section>
    );
  }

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
      const done = await data.reassignSets(
        { setIds: preview.moving.map((r) => r.set.id), exerciseId: stage.targetId },
        { operationId: stage.operationId, accountId },
      );
      sending.current = false;
      setBusy(false);
      if (done.ok) return setStage({ name: 'done', answer: done.value, targetId: stage.targetId });
      setProblem(failureText(done.error));
    };
    const blocked = !online
      ? t('error.offlineWrite')
      : notes === 'loading'
        ? tReassign('strength.reassign.notesChecking')
        : notes === 'failed'
          ? tReassign('strength.reassign.notesFailed')
          : null;
    return (
      <section className="strength strength__reassign">
        {title}
        <h2>{tReassign('strength.reassign.previewTitle')}</h2>
        <p>
          {pluralText(
            tReassign('strength.reassign.summary', {
              n: String(n),
              from: source?.name ?? '',
              to: nameOf(stage.targetId),
            }),
            n,
          )}
        </p>
        <p>{tReassign('strength.reassign.unchanged')}</p>
        {preview.alreadyOnTarget > 0 ? (
          <p>
            {pluralText(
              tReassign('strength.reassign.already', { n: String(preview.alreadyOnTarget) }),
              preview.alreadyOnTarget,
            )}
          </p>
        ) : null}
        <ol className="strength__sets">
          {preview.moving.map(({ session, set }) => (
            <li key={set.id} className="strength__set strength__set--history">
              <span>{shortDate(session.sessionDate, today)}</span>
              <span>{setSummary(set)}</span>
            </li>
          ))}
        </ol>
        <h2>{tReassign('strength.reassign.notesTitle')}</h2>
        {notes === 'loading' ? (
          <LoadingState rows={1} />
        ) : notes === 'failed' ? (
          <>
            <p role="alert">{tReassign('strength.reassign.notesFailed')}</p>
            <Button
              variant="secondary"
              onPress={() => {
                setNotes('loading');
                setNoteAttempt((k) => k + 1);
              }}
            >
              {t('action.retry')}
            </Button>
          </>
        ) : flagged.length === 0 ? (
          <p>{tReassign('strength.reassign.notesNone')}</p>
        ) : (
          <>
            <p>{tReassign('strength.reassign.notesIntro')}</p>
            <ul>
              {flagged.map((s) => {
                const count = notes.get(s.id) ?? 0;
                return (
                  <li key={s.id}>
                    {pluralText(
                      tReassign('strength.reassign.notesItem', {
                        date: shortDate(s.sessionDate, today),
                        n: String(count),
                      }),
                      count,
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <Problem text={problem} />
        <div className="strength__actions">
          <Button
            variant="primary"
            busy={busy}
            {...(blocked ? { blockedReason: blocked } : {})}
            onPress={() => void confirm()}
          >
            {tReassign('strength.reassign.confirm')}
          </Button>
          <Button
            variant="text"
            {...(busy ? { blockedReason: tReassign('strength.reassign.sending') } : {})}
            onPress={() => {
              setProblem(null);
              setStage({ name: 'pick' });
            }}
          >
            {tReassign('strength.reassign.edit')}
          </Button>
        </div>
      </section>
    );
  }

  const targets = exercises.filter((e) => e.id !== exerciseId).map((e) => ({ value: e.id, label: e.name }));
  return (
    <section className="strength strength__reassign">
      {title}
      {source ? <p>{tReassign('strength.reassign.from', { name: source.name })}</p> : null}
      {rows.length === 0 ? (
        <EmptyState text={tReassign('strength.reassign.noSets')} />
      ) : (
        <>
          <fieldset>
            <legend>{tReassign('strength.reassign.pick')}</legend>
            {rows.map(({ session, set }) => (
              <Checkbox
                key={set.id}
                label={pickLabel(session.sessionDate, set)}
                checked={chosen.has(set.id)}
                onChange={(on) => toggle(set.id, on)}
              />
            ))}
          </fieldset>
          <ChoiceGroup
            legend={tReassign('strength.reassign.target')}
            appearance="radios"
            value={targetId}
            options={targets}
            onChange={(v) => {
              setProblem(null);
              setTargetId(v as Uuid);
            }}
          />
          <Problem text={problem} />
          <Button variant="primary" onPress={showPreview}>
            {tReassign('strength.reassign.preview')}
          </Button>
        </>
      )}
    </section>
  );
}

/** "12 dec. 2026 · 80 kg × 8": the date and the set, as the person saw it when saving. */
function pickLabel(date: CivilDate, set: PerformedSet): string {
  return [formatCivilDate(date, 'short'), setSummary(set)].join(' · ');
}

/** A refused reassignment: a set that is no longer the client's own says so; everything else is the common text. */
function failureText(error: CommandError<StrengthError>): string {
  if (error.kind === 'not_found') return tReassign('strength.reassign.gone');
  return commandText(error);
}
