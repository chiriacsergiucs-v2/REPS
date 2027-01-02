// SCR-022 Session (F-018 revise, F-045 date; screens.md): one confirmed session of the owner. An edit sends the whole
// ordered set list with the base revision (C-ST-09, D-344); a stale revision shows the conflict panel (BR-020). The
// last set cannot be deleted alone (D-347): the session is deleted instead, with Undo until leaving (D-342). Trainer
// notes and the client's comments arrive with WP-059 through the `coaching` slot: 390 px below the sets, 1280 px in a
// right pane (G-057).
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { durationText, toRevised } from '@reps/app-core/strength';
import { formatCivilDate, t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import {
  Button,
  ConfirmDialog,
  ConflictPanel,
  Dialog,
  EmptyState,
  LoadingState,
  TextField,
  useToast,
  useDocumentTitle,
  useFocusAfterRemoval,
  useFocusWhenLost,
  HeroImage,
} from '../../../ui-kit/index.ts';
import {
  sessionBlocks,
  validateSet,
  type PerformedSet,
  type SetProblem,
  type WorkoutSession,
} from '@reps/domain-strength/model';
import type { RevisedSet } from '@reps/domain-strength/data';
import { SetFields } from './ActiveWorkoutScreen.tsx';
import {
  commandText,
  inputText,
  Problem,
  sendOnce,
  SetActions,
  setsText,
  setSummary,
  type StrengthContext,
  type SupersetParts,
  type WarmupParts,
} from './shared.tsx';
import type { EffortParts } from './effort.tsx';
import './strength.css';

const SEPARATOR = ' · ';

type Edit = { sets: RevisedSet[]; sessionDate: CivilDate };

export function SessionScreen({
  ctx,
  sessionId,
  coaching,
  superset,
  warmup,
  effort: effortView,
}: {
  ctx: StrengthContext;
  sessionId: Uuid;
  coaching?: ReactNode;
  /** F-046 parts (grouped sets together), passed only by a build that enables it (T-201). */
  superset?: SupersetParts | undefined;
  /** F-049 parts (the warm-up marker), passed only by a build that enables it (T-201). */
  warmup?: WarmupParts | undefined;
  /** F-050 parts (the read-only rating), passed only by a build that enables it (T-201). */
  effort?: EffortParts | undefined;
}): ReactElement {
  const { data, accountId, nav } = ctx;
  const toast = useToast();
  const [session, setSession] = useState<WorkoutSession | 'loading' | 'missing' | 'failed'>('loading');
  const [deleted, setDeleted] = useState<WorkoutSession | null>(null);
  const [editing, setEditing] = useState<{
    set: PerformedSet;
    values: { load: string; unit: 'kg' | 'lb' | null; reps: string };
    problems: SetProblem[];
  } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmSet, setConfirmSet] = useState<PerformedSet | null>(null);
  const [conflict, setConflict] = useState<{ current: WorkoutSession; mine: Edit; names: Map<Uuid, string> } | null>(
    null,
  );
  const [message, setMessage] = useState<string | null>(null);
  // The date as typed: a date field reports every step (a year typed digit by digit), so it is saved on blur.
  const [dateDraft, setDateDraft] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const watchRemoval = useFocusAfterRemoval();
  const heading = useRef<HTMLHeadingElement>(null);
  useDocumentTitle(
    deleted
      ? t('session.deleted')
      : session === 'loading'
        ? null
        : session === 'missing'
          ? t('session.missing')
          : session === 'failed'
            ? t('error.generic')
            : t('session.title', { date: formatCivilDate(session.sessionDate) }),
  );

  // Deleting and restoring the session swap the whole view: the new heading takes focus.
  useFocusWhenLost(typeof session === 'object' ? deleted !== null : null, () => heading.current);

  // An Undo is pressed later: it works on the session as it is then.
  const latest = useRef<WorkoutSession | null>(null);
  useEffect(() => {
    if (typeof session === 'object') latest.current = session;
  }, [session]);

  useEffect(() => {
    let live = true;
    void data.getSession(sessionId).then((r) => {
      if (!live) return;
      setSession(r.ok ? r.value : r.error.kind === 'not_found' ? 'missing' : 'failed');
    });
    return () => {
      live = false;
    };
  }, [data, sessionId, attempt]);

  if (session === 'loading') return <LoadingState rows={3} />;
  if (session === 'missing' || session === 'failed') {
    return (
      <section className="strength">
        <h1 tabIndex={-1} className="screen__title">
          {session === 'missing' ? t('session.missing') : t('error.generic')}
        </h1>
        {session === 'failed' ? (
          <Button
            variant="secondary"
            onPress={() => {
              setSession('loading');
              setAttempt((n) => n + 1);
            }}
          >
            {t('action.retry')}
          </Button>
        ) : null}
        <a className="link" href={nav.href(nav.workouts)}>
          {t('session.goToWorkouts')}
        </a>
      </section>
    );
  }
  const current = session;

  /** `restored` is a set that `base` no longer holds (Undo): a conflict still names its exercise. */
  const revise = async (
    edit: Edit,
    base: WorkoutSession,
    restored?: PerformedSet,
  ): Promise<'saved' | 'conflict' | 'refused'> => {
    const done = await sendOnce(accountId, 'reviseSession', { id: base.id, rev: base.revision, edit }, (o) =>
      data.reviseSession(
        { sessionId: base.id, baseRevision: base.revision, sessionDate: edit.sessionDate, sets: edit.sets },
        o,
      ),
    );
    if (done.ok) {
      setSession(done.value);
      setConflict(null);
      setMessage(null);
      return 'saved';
    }
    const e = done.error;
    if (e.kind === 'stale_revision') {
      const known = [...base.sets, ...(restored ? [restored] : [])];
      const names = new Map(known.map((s) => [s.exerciseId, s.exerciseName]));
      setConflict({ current: e.current, mine: edit, names });
      setEditing(null);
      return 'conflict';
    }
    if (e.kind === 'invalid' && e.code === 'delete_session_instead') setMessage(t('session.lastSet'));
    else setMessage(commandText(e));
    return 'refused';
  };

  const removeSet = (set: PerformedSet) => {
    if (current.sets.length === 1) return setMessage(t('session.lastSet'));
    setConfirmSet(set);
  };

  // D-342: the set is put back at its former position with everything it held.
  const restoreSet = async (set: PerformedSet) => {
    const base = latest.current;
    if (!base || base.sets.some((s) => s.id === set.id)) return;
    const { groupId, isWarmup, effort, excludedFromComparison } = set;
    const sets: RevisedSet[] = base.sets.map(toRevised);
    sets.splice(Math.min(set.position - 1, sets.length), 0, {
      ...toRevised(set),
      ...(groupId === undefined ? {} : { groupId }),
      ...(isWarmup === undefined ? {} : { isWarmup }),
      ...(effort === undefined ? {} : { effort }),
      excludedFromComparison,
    });
    const edit = { sets: sets.map((s, i) => ({ ...s, position: i + 1 })), sessionDate: base.sessionDate };
    // Not saved and no conflict to resolve: the Undo stays on offer.
    if ((await revise(edit, base, set)) === 'refused') offerUndo(set);
  };

  const offerUndo = (set: PerformedSet) =>
    toast.show({
      text: t('active.setDeleted'),
      tone: 'info',
      action: { label: t('action.undoDelete'), onPress: () => void restoreSet(set) },
    });

  const deleteSet = async (set: PerformedSet) => {
    setConfirmSet(null);
    const sets = current.sets.filter((s) => s.id !== set.id).map((s, i) => ({ ...toRevised(s), position: i + 1 }));
    watchRemoval(document.querySelector(`[data-set="${set.id}"]`), () => heading.current);
    if ((await revise({ sets, sessionDate: current.sessionDate }, current)) === 'saved') offerUndo(set);
  };

  const saveEdit = () => {
    if (!editing) return;
    const valid = validateSet(editing.values);
    if (!valid.ok) return setEditing({ ...editing, problems: valid.error });
    const sets = current.sets.map((s) =>
      s.id === editing.set.id ? { ...toRevised(s), ...valid.value } : toRevised(s),
    );
    void revise({ sets, sessionDate: current.sessionDate }, current).then((r) => r === 'saved' && setEditing(null));
  };

  const commitDate = async () => {
    if (dateDraft === null) return;
    const parsed = parseCivilDate(dateDraft);
    if (parsed.ok && parsed.value !== current.sessionDate) {
      await revise({ sets: current.sets.map(toRevised), sessionDate: parsed.value }, current);
    }
    // A later edit of the field stays; the one just handled gives way to the stored date.
    setDateDraft((now) => (now === dateDraft ? null : now));
  };

  // A restore the server did not take says why and offers the Undo again; a stale revision cannot be sent again.
  const offerSessionUndo = (removed: { id: Uuid; revision: number }) =>
    toast.show({
      text: t('session.deleted'),
      tone: 'info',
      action: {
        label: t('action.undoDelete'),
        onPress: () => {
          setMessage(null);
          void sendOnce(accountId, 'restoreSession', { id: removed.id, rev: removed.revision }, (o) =>
            data.setSessionDeleted({ sessionId: removed.id, baseRevision: removed.revision, deleted: false }, o),
          ).then((back) => {
            if (back.ok) {
              setDeleted(null);
              setSession({ ...current, ...back.value });
              return;
            }
            if (back.error.kind === 'stale_revision') return setMessage(t('conflict.title'));
            setMessage(commandText(back.error));
            offerSessionUndo(removed);
          });
        },
      },
    });

  const deleteSession = async () => {
    setConfirmDelete(false);
    const done = await sendOnce(accountId, 'deleteSession', { id: current.id, rev: current.revision }, (o) =>
      data.setSessionDeleted({ sessionId: current.id, baseRevision: current.revision, deleted: true }, o),
    );
    if (!done.ok)
      return setMessage(done.error.kind === 'stale_revision' ? t('conflict.title') : commandText(done.error));
    setMessage(null);
    setDeleted({ ...current, ...done.value });
    offerSessionUndo(done.value);
  };

  if (deleted) {
    return (
      <section className="strength">
        <h1 ref={heading} tabIndex={-1} className="screen__title">
          {t('session.deleted')}
        </h1>
        <Problem text={message} />
        <a className="link" href={nav.href(nav.workouts)}>
          {t('session.goToWorkouts')}
        </a>
      </section>
    );
  }

  // Without the F-046 parts a group is not shown: every exercise keeps its own block, as before.
  const blocks = sessionBlocks(current.sets, { groups: superset !== undefined });
  const setNumber = (set: PerformedSet): number =>
    current.sets.filter((s) => s.exerciseId === set.exerciseId).findIndex((s) => s.id === set.id) + 1;
  const named = (action: string, set: PerformedSet): string => {
    const item = t('a11y.setItem', { n: String(setNumber(set)), summary: setSummary(set), exercise: set.exerciseName });
    return t('a11y.itemAction', { action, item });
  };
  const renderSet = (s: PerformedSet, text: string): ReactElement => (
    <li key={s.id} data-set={s.id} className="strength__set">
      <span>
        <span>{t('session.setNumber', { n: String(setNumber(s)) })}</span>
        {SEPARATOR}
        <span>{text}</span>
      </span>
      {warmup ? <warmup.Marker set={s} /> : null}
      {effortView ? <effortView.Marker set={s} /> : null}
      <SetActions
        editName={named(t('active.editSet'), s)}
        deleteName={named(t('active.deleteSet'), s)}
        onEdit={() => {
          setMessage(null);
          setEditing({
            set: s,
            values: { load: inputText(s.loadValue), unit: s.loadUnit, reps: String(s.reps) },
            problems: [],
          });
        }}
        onDelete={() => removeSet(s)}
      />
    </li>
  );
  const about = [current.routineName, durationText(current.durationSeconds)].filter(Boolean).join(' · ');
  return (
    <section className="strength session">
      <div className="screen-header screen-header--stacked">
        <HeroImage art="antrenament-incheiat" variant="thumb" />
        <div className="screen-header__text">
          <h1 ref={heading} tabIndex={-1} className="screen__title">
            {t('session.title', { date: formatCivilDate(current.sessionDate) })}
          </h1>
          {about ? <p className="strength__cue">{about}</p> : null}
        </div>
      </div>
      <div className="card">
        <TextField
          label={t('active.date')}
          type="date"
          value={dateDraft ?? current.sessionDate}
          onChange={setDateDraft}
          onBlur={() => void commitDate()}
        />
      </div>
      {conflict ? (
        <ConflictPanel
          current={<SetList sets={conflict.current.sets} />}
          mine={
            <SetList
              sets={conflict.mine.sets.map((s) => ({ ...s, exerciseName: conflict.names.get(s.exerciseId) ?? '' }))}
            />
          }
          onReapply={() => {
            setSession(conflict.current);
            void revise(conflict.mine, conflict.current);
          }}
          onDrop={() => {
            setSession(conflict.current);
            setConflict(null);
          }}
        />
      ) : null}
      <div className={coaching ? 'strength__session' : 'strength__pane'}>
        <div className="strength__pane">
          {blocks.length === 0 ? <EmptyState text={t('workouts.empty')} /> : null}
          {blocks.map((block) =>
            block.kind === 'superset' && superset ? (
              <superset.Block key={'g-' + block.groupId} block={block} renderSet={renderSet} />
            ) : (
              <section
                key={block.kind === 'exercise' ? 'e-' + block.exerciseId : 'g-' + block.groupId}
                className="strength__block"
              >
                {block.kind === 'exercise' ? (
                  <div className="strength__block-head">
                    <h2>
                      {nav.exerciseHistory ? (
                        <a className="link" href={nav.href(nav.exerciseHistory(block.exerciseId))}>
                          {block.exerciseName}
                        </a>
                      ) : (
                        block.exerciseName
                      )}
                    </h2>
                    <span className="strength__badge">{setsText(block.sets.length)}</span>
                  </div>
                ) : null}
                <ol className="strength__sets">{block.sets.map((s) => renderSet(s, setSummary(s)))}</ol>
              </section>
            ),
          )}
          {/* While the edit dialog is open its own message is inside it: the page is behind the modal. */}
          <Problem text={editing ? null : message} />
        </div>
        {coaching ? <div className="strength__pane">{coaching}</div> : null}
      </div>
      <Button variant="danger" icon="trash" onPress={() => setConfirmDelete(true)}>
        {t('session.delete')}
      </Button>
      {editing ? (
        <Dialog
          title={t('active.editSet')}
          open
          dirty={
            JSON.stringify(editing.values) !==
            JSON.stringify({
              load: inputText(editing.set.loadValue),
              unit: editing.set.loadUnit,
              reps: String(editing.set.reps),
            })
          }
          onClose={() => setEditing(null)}
          footer={
            <Button variant="primary" onPress={saveEdit}>
              {t('action.saveChanges')}
            </Button>
          }
        >
          <SetFields
            values={editing.values}
            problems={editing.problems}
            onChange={(values) => setEditing({ ...editing, values })}
          />
          <Problem text={message} />
        </Dialog>
      ) : null}
      <ConfirmDialog
        open={confirmSet !== null}
        title={t('active.deleteSet')}
        body={
          confirmSet
            ? t('session.setDeleteConfirm', {
                set: [confirmSet.exerciseName, setSummary(confirmSet)].join(' · '),
              })
            : ''
        }
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => confirmSet && void deleteSet(confirmSet)}
        onCancel={() => setConfirmSet(null)}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={t('session.delete')}
        body={t('session.deleteConfirm')}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => void deleteSession()}
        onCancel={() => setConfirmDelete(false)}
      />
    </section>
  );
}

function SetList({ sets }: { sets: ReadonlyArray<RevisedSet & { exerciseName: string }> }): ReactElement {
  return (
    <ol className="strength__sets">
      {sets.map((s) => (
        <li key={s.id}>{[s.exerciseName, setSummary(s)].join(' · ')}</li>
      ))}
    </ol>
  );
}
