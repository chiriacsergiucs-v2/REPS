// The native session detail (F-018 revise, F-045 date; web: SCR-022): one confirmed session of the athlete. An edit sends the
// whole ordered set list with the base revision (C-ST-09, D-344); a stale revision shows the conflict panel (BR-020). The
// last set cannot be deleted alone (D-347): the session is deleted instead, with Undo (D-342). Every command keeps one
// operation id per intended action until a definitive answer (`runWithPending`, BR-019), so a press repeated after an
// unconfirmed answer is the same command. The result is kept with the account and session it answers for, so another
// session never shows this one's data. The session date is changed with a day stepper and an explicit save; it was never typed,
// so the native date picker (DateField, Question 763) did not replace it. Offline the writes are refused with the offline message (ADR-010).
// Task 743 mounts `SessionCoaching` (mode 'client') in the `coaching` slot below the sets; the route file passes it.
import { formatCivilDate, t } from '@reps/i18n';
import {
  strengthData,
  validateSet,
  type PerformedSet,
  type RevisedSet,
  type SetProblem,
  type WorkoutSession,
} from '@reps/domain-strength';
import type { Uuid } from '@reps/shared/ids';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, Button, ConfirmDialog, ListRow, Screen, StatusBanner } from '@reps/ui-native';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { SetFields, toForm, type FormValues } from './SetFields.tsx';
import { commandText, setSummary } from './shared.ts';

type Edit = { sets: RevisedSet[]; sessionDate: CivilDate };
const toRevised = (s: PerformedSet): RevisedSet => ({
  id: s.id,
  exerciseId: s.exerciseId,
  position: s.position,
  loadValue: s.loadValue,
  loadUnit: s.loadUnit,
  reps: s.reps,
});
const nameOf = (session: WorkoutSession, exerciseId: Uuid): string =>
  session.sets.find((s) => s.exerciseId === exerciseId)?.exerciseName ?? '';

/** A session with the key it answers for and the read it was made after: a newer read replaces it. */
type Shown = { key: string; session: WorkoutSession; after: unknown };

export function SessionScreen({ sessionId, coaching }: { sessionId: Uuid; coaching?: ReactNode }) {
  const { accountId, online } = useJournalContext();
  const key = accountId === null ? null : `${accountId}|session|${sessionId}`;
  const [load, reload] = useLoad(() => strengthData.getSession(sessionId), {
    key,
    onUnauthenticated: strengthRoutes.signIn,
  });
  // A command's answer replaces the read at once; a later read replaces that (`after` is the read it was made after).
  const [override, setOverride] = useState<Shown | null>(null);
  const [deleted, setDeleted] = useState<Shown | null>(null);
  const [editing, setEditing] = useState<{ set: PerformedSet; values: FormValues; problems: SetProblem[] } | null>(
    null,
  );
  const [dateDraft, setDateDraft] = useState<CivilDate | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [conflict, setConflict] = useState<{ current: WorkoutSession; mine: Edit } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (accountId === null || key === null) return null;
  const show = (session: WorkoutSession) => setOverride({ key, session, after: load });
  const current =
    override && override.key === key && override.after === load
      ? override.session
      : load.status === 'ready'
        ? load.value
        : null;
  const goBack = <Button variant="secondary" label={t('session.goToWorkouts')} onPress={strengthRoutes.afterFinish} />;

  if (deleted && deleted.key === key) {
    const undo = async () => {
      setBusy(true);
      const input = { sessionId: deleted.session.id, baseRevision: deleted.session.revision, deleted: false };
      const back = await runWithPending(
        pendingKey(accountId, 'strength_set_session_deleted', sessionId, 'undo'),
        input,
        (operationId) => strengthData.setSessionDeleted(input, { operationId, accountId }),
      );
      setBusy(false);
      if (back.ok) {
        setDeleted(null);
        setMessage(null);
        return show(back.value);
      }
      setMessage(back.error.kind === 'stale_revision' ? t('conflict.title') : commandText(back.error));
    };
    return (
      <Screen scroll>
        <AppText variant="title">{t('session.deleted')}</AppText>
        {message ? <StatusBanner tone="error" message={message} /> : null}
        <Button label={t('action.undoDelete')} disabled={busy} onPress={() => void undo()} />
        {goBack}
      </Screen>
    );
  }

  if (!current) {
    if (load.status === 'error') {
      const missing = load.error.kind === 'not_found';
      return (
        <Screen scroll>
          <AppText variant="title">{missing ? t('session.missing') : t('error.generic')}</AppText>
          {missing ? null : <Button variant="secondary" label={t('action.retry')} onPress={reload} />}
          {goBack}
        </Screen>
      );
    }
    return (
      <Screen>
        <AppText color="muted">{t('state.loading')}</AppText>
      </Screen>
    );
  }

  const revise = async (edit: Edit, base: WorkoutSession): Promise<boolean> => {
    setMessage(null);
    if (!online) {
      setMessage(t('error.offlineWrite'));
      return false;
    }
    setBusy(true);
    const input = { sessionId: base.id, baseRevision: base.revision, sessionDate: edit.sessionDate, sets: edit.sets };
    const done = await runWithPending(pendingKey(accountId, 'strength_revise_session', base.id), input, (operationId) =>
      strengthData.reviseSession(input, { operationId, accountId }),
    );
    setBusy(false);
    if (done.ok) {
      show(done.value);
      // Only a saved day change consumes the typed day; a set edit or delete keeps an unsaved one.
      if (edit.sessionDate === dateDraft) setDateDraft(null);
      setConflict(null);
      return true;
    }
    const e = done.error;
    if (e.kind === 'stale_revision') {
      setConflict({ current: e.current, mine: edit });
      setEditing(null);
    } else if (e.kind === 'invalid' && e.code === 'delete_session_instead') setMessage(t('session.lastSet'));
    else setMessage(commandText(e));
    return false;
  };

  const removeSet = (set: PerformedSet) => {
    if (current.sets.length === 1) return setMessage(t('session.lastSet'));
    const sets = current.sets.filter((s) => s.id !== set.id).map((s, i) => ({ ...toRevised(s), position: i + 1 }));
    void revise({ sets, sessionDate: current.sessionDate }, current);
  };

  const saveEdit = () => {
    if (!editing) return;
    const valid = validateSet(editing.values);
    if (!valid.ok) return setEditing({ ...editing, problems: valid.error });
    const sets = current.sets.map((s) =>
      s.id === editing.set.id ? { ...toRevised(s), ...valid.value } : toRevised(s),
    );
    void revise({ sets, sessionDate: current.sessionDate }, current).then((ok) => ok && setEditing(null));
  };

  const deleteSession = async () => {
    setConfirmDelete(false);
    setMessage(null);
    if (!online) return setMessage(t('error.offlineWrite'));
    setBusy(true);
    const input = { sessionId: current.id, baseRevision: current.revision, deleted: true };
    const done = await runWithPending(
      pendingKey(accountId, 'strength_set_session_deleted', current.id, 'delete'),
      input,
      (operationId) => strengthData.setSessionDeleted(input, { operationId, accountId }),
    );
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind === 'stale_revision') reload();
      return setMessage(done.error.kind === 'stale_revision' ? t('conflict.title') : commandText(done.error));
    }
    setDeleted({ key, session: done.value, after: load });
  };

  const exercises = [...new Map(current.sets.map((s) => [s.exerciseId, s.exerciseName])).entries()];
  const date = dateDraft ?? current.sessionDate;
  return (
    <Screen scroll>
      <AppText variant="title">{t('session.title', { date: formatCivilDate(current.sessionDate) })}</AppText>

      <View style={{ gap: 8 }}>
        <AppText variant="caption" color="muted">
          {t('active.date')}
        </AppText>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Button
            variant="secondary"
            label={t('date.prevDay')}
            disabled={busy}
            onPress={() => setDateDraft(addDays(date, -1))}
          />
          <AppText accessibilityLiveRegion="polite">{formatCivilDate(date, 'long')}</AppText>
          <Button
            variant="secondary"
            label={t('date.nextDay')}
            disabled={busy}
            onPress={() => setDateDraft(addDays(date, 1))}
          />
        </View>
        {dateDraft !== null && dateDraft !== current.sessionDate ? (
          <Button
            label={t('action.saveChanges')}
            disabled={busy}
            onPress={() => void revise({ sets: current.sets.map(toRevised), sessionDate: dateDraft }, current)}
          />
        ) : null}
      </View>

      {conflict ? (
        <View style={{ gap: 8 }}>
          <StatusBanner tone="error" message={t('conflict.title')} />
          <AppText>{t('conflict.current')}</AppText>
          {conflict.current.sets.map((s) => (
            <AppText key={s.id}>{[s.exerciseName, setSummary(s)].join(' · ')}</AppText>
          ))}
          <AppText>{t('conflict.mine')}</AppText>
          {conflict.mine.sets.map((s) => (
            <AppText key={s.id}>{[nameOf(current, s.exerciseId), setSummary(s)].join(' · ')}</AppText>
          ))}
          <Button
            label={t('conflict.reapply')}
            disabled={busy}
            onPress={() => {
              show(conflict.current);
              void revise(conflict.mine, conflict.current);
            }}
          />
          <Button
            variant="secondary"
            label={t('conflict.drop')}
            onPress={() => {
              show(conflict.current);
              setConflict(null);
            }}
          />
        </View>
      ) : null}

      {exercises.length === 0 ? <AppText color="muted">{t('workouts.empty')}</AppText> : null}
      {exercises.map(([exerciseId, name]) => (
        <View key={exerciseId} style={{ gap: 8 }}>
          <ListRow title={name} onPress={() => strengthRoutes.exerciseHistory(exerciseId)} />
          {current.sets
            .filter((s) => s.exerciseId === exerciseId)
            .map((s) => (
              <ListRow
                key={s.id}
                title={setSummary(s)}
                trailing={
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button
                      variant="secondary"
                      label={t('active.editSet')}
                      disabled={busy}
                      onPress={() => setEditing({ set: s, values: toForm(s), problems: [] })}
                    />
                    <Button
                      variant="secondary"
                      label={t('active.deleteSet')}
                      disabled={busy}
                      onPress={() => removeSet(s)}
                    />
                  </View>
                }
              />
            ))}
        </View>
      ))}

      {editing ? (
        <View style={{ gap: 8 }}>
          <AppText>{t('active.editSet')}</AppText>
          <SetFields
            values={editing.values}
            problems={editing.problems}
            onChange={(values) => setEditing({ ...editing, values })}
          />
          <Button label={t('action.saveChanges')} disabled={busy} onPress={saveEdit} />
          <Button variant="secondary" label={t('action.cancel')} onPress={() => setEditing(null)} />
        </View>
      ) : null}

      {message ? <StatusBanner tone="error" message={message} /> : null}

      {/* Task 743 mount point: SessionCoaching in client mode, passed by the route file (notes and the client's comments). */}
      {coaching}

      <Button variant="danger" label={t('session.delete')} disabled={busy} onPress={() => setConfirmDelete(true)} />
      <Button variant="secondary" label={t('action.back')} onPress={strengthRoutes.back} />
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
    </Screen>
  );
}
