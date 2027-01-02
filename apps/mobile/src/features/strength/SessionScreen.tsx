// The native session detail (F-018 revise, F-045 date; web: SCR-022): one confirmed session of the athlete. An edit sends the
// whole ordered set list with the base revision (C-ST-09, D-344); a stale revision shows the conflict panel (BR-020). The
// last set cannot be deleted alone (D-347): the session is deleted instead, with Undo (D-342). Every command keeps one
// operation id per intended action until a definitive answer (`runWithPending`, BR-019), so a press repeated after an
// unconfirmed answer is the same command. The result is kept with the account and session it answers for, so another
// session never shows this one's data. The session date is changed with a day stepper and an explicit save; it was never typed,
// so the native date picker (DateField, Question 763) did not replace it. Offline the writes are refused with the offline message (ADR-010).
// Task 743 mounts `SessionCoaching` (mode 'client') in the `coaching` slot below the sets; the route file passes it.
import { durationText } from '@reps/app-core/strength';
import { toRevised } from '@reps/app-core/strength';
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
import {
  AppText,
  BackControl,
  Button,
  ConfirmDialog,
  IconButton,
  List,
  ListRow,
  Screen,
  StatusBanner,
  Stepper,
  Surface,
  TextButton,
  useFormFocus,
  useTheme,
  HeroImage,
} from '@reps/ui-native';
import { useState, type ReactNode } from 'react';
import { AccessibilityInfo, Alert, View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { SetFields, toForm, type FormValues } from './SetFields.tsx';
import { commandText, effortText, setSummary, setsText } from './shared.ts';
import { FEATURE_F_050 } from '../feature-constants.ts';
import { ConflictPanel } from '../ConflictPanel.tsx';
import { LoadingLine } from '../ui.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { confirmDiscard } from '../confirm-discard.ts';
import { LeaveScope, useConfirmLeave, useLeaveScope } from '../use-confirm-leave.ts';

type Edit = { sets: RevisedSet[]; sessionDate: CivilDate };
const nameOf = (session: WorkoutSession, exerciseId: Uuid): string =>
  session.sets.find((s) => s.exerciseId === exerciseId)?.exerciseName ?? '';

/** A session with the key it answers for and the read it was made after: a newer read replaces it. */
type Shown = { key: string; session: WorkoutSession; after: unknown };

export function SessionScreen({ sessionId, coaching }: { sessionId: Uuid; coaching?: ReactNode }) {
  const theme = useTheme();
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
  const { headingRef, openerRef } = useFormFocus(editing?.set.id ?? null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [conflict, setConflict] = useState<{ current: WorkoutSession; mine: Edit } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const current =
    override && override.key === key && override.after === load
      ? override.session
      : load.status === 'ready'
        ? load.value
        : null;
  // One leave guard for the route: the set form, the day, a held conflict and what the coaching slot reports.
  const slot = useLeaveScope();
  const editDirty = editing !== null && JSON.stringify(editing.values) !== JSON.stringify(toForm(editing.set));
  const dateDirty = dateDraft !== null && current !== null && dateDraft !== current.sessionDate;
  const gone = deleted !== null && deleted.key === key;
  useConfirmLeave(!gone && current !== null && (slot.dirty || editDirty || dateDirty || conflict !== null));

  if (accountId === null || key === null) return null;
  const show = (session: WorkoutSession) => setOverride({ key, session, after: load });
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
        return show({ ...deleted.session, ...back.value });
      }
      if (back.error.kind !== 'stale_revision') return setMessage(commandText(back.error));
      // The next Undo press sends the revision the database holds now.
      setDeleted({ ...deleted, session: { ...deleted.session, revision: back.error.currentRevision } });
      setMessage(t('conflict.title'));
    };
    return (
      <Screen scroll>
        {goBack}
        <AppText variant="title">{t('session.deleted')}</AppText>
        {message ? <StatusBanner tone="error" message={message} /> : null}
        <TextButton label={t('action.undoDelete')} disabled={busy} onPress={() => void undo()} />
      </Screen>
    );
  }

  if (!current) {
    if (load.status === 'error') {
      const missing = load.error.kind === 'not_found';
      return (
        <Screen scroll>
          {goBack}
          {missing ? <AppText variant="title">{t('session.missing')}</AppText> : <RetryBlock onRetry={reload} />}
        </Screen>
      );
    }
    return (
      <Screen scroll>
        {goBack}
        <LoadingLine />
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
    const sets = current.sets.filter((s) => s.id !== set.id).map((s, i) => ({ ...toRevised(s), position: i + 1 }));
    void revise({ sets, sessionDate: current.sessionDate }, current);
  };

  // A set is named by its number within the exercise, so a screen reader or voice control picks the right one.
  const setNumber = (set: PerformedSet): number =>
    current.sets.filter((s) => s.exerciseId === set.exerciseId).findIndex((s) => s.id === set.id) + 1;
  const setName = (set: PerformedSet): string =>
    t('a11y.setItem', {
      n: String(setNumber(set)),
      summary: setSummary(set),
      exercise: nameOf(current, set.exerciseId),
    });
  const named = (action: string, set: PerformedSet) => t('a11y.itemAction', { action, item: setName(set) });

  const confirmRemoveSet = (set: PerformedSet) => {
    if (current.sets.length === 1) return setMessage(t('session.lastSet'));
    if (!online) return setMessage(t('error.offlineWrite'));
    Alert.alert(named(t('active.deleteSet'), set), undefined, [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('action.delete'), style: 'destructive', onPress: () => removeSet(set) },
    ]);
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
    setDeleted({ key, session: { ...current, ...done.value }, after: load });
    AccessibilityInfo.announceForAccessibility(t('session.deleted'));
  };

  const exercises = [...new Map(current.sets.map((s) => [s.exerciseId, s.exerciseName])).entries()];
  const date = dateDraft ?? current.sessionDate;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
      <View style={{ alignItems: 'center', gap: theme.spacing.space2 }}>
        <HeroImage art="antrenament-incheiat" variant="thumb" />
        <AppText variant="title">{t('session.title', { date: formatCivilDate(current.sessionDate) })}</AppText>
        {current.routineName || current.durationSeconds ? (
          <AppText color="muted">
            {[current.routineName, durationText(current.durationSeconds)].filter(Boolean).join(' · ')}
          </AppText>
        ) : null}
      </View>

      <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space6 }}>
        <AppText variant="caption" color="muted">
          {t('active.date')}
        </AppText>
        <Stepper
          value={formatCivilDate(date, 'long')}
          previousLabel={t('date.prevDay')}
          nextLabel={t('date.nextDay')}
          previousDisabled={busy}
          nextDisabled={busy}
          onPrevious={() => setDateDraft(addDays(date, -1))}
          onNext={() => setDateDraft(addDays(date, 1))}
        />
        {dateDraft !== null && dateDraft !== current.sessionDate ? (
          <Button
            variant={editing ? 'secondary' : 'primary'}
            label={t('action.saveChanges')}
            disabled={busy}
            onPress={() => void revise({ sets: current.sets.map(toRevised), sessionDate: dateDraft }, current)}
          />
        ) : null}
      </Surface>

      {conflict ? (
        <ConflictPanel
          disabled={busy}
          onReapply={() => {
            show(conflict.current);
            void revise(conflict.mine, conflict.current);
          }}
          onDrop={() => {
            show(conflict.current);
            setConflict(null);
          }}
        >
          <AppText>{t('conflict.current')}</AppText>
          {conflict.current.sets.map((s) => (
            <AppText key={s.id}>{[s.exerciseName, setSummary(s)].join(' · ')}</AppText>
          ))}
          <AppText>{t('conflict.mine')}</AppText>
          {conflict.mine.sets.map((s) => (
            <AppText key={s.id}>{[nameOf(current, s.exerciseId), setSummary(s)].join(' · ')}</AppText>
          ))}
        </ConflictPanel>
      ) : null}

      {exercises.length === 0 ? <AppText color="muted">{t('workouts.empty')}</AppText> : null}
      {exercises.map(([exerciseId, name]) => (
        <List key={exerciseId}>
          <ListRow
            title={name}
            trailing={
              <AppText variant="caption" color="muted">
                {setsText(current.sets.filter((s) => s.exerciseId === exerciseId).length)}
              </AppText>
            }
            onPress={() => strengthRoutes.exerciseHistory(exerciseId)}
          />
          {current.sets
            .filter((s) => s.exerciseId === exerciseId)
            .map((s) => (
              <ListRow
                key={s.id}
                title={[t('session.setNumber', { n: String(setNumber(s)) }), setSummary(s)].join(' · ')}
                {...(FEATURE_F_050 ? { subtitle: effortText(s) } : {})}
                trailing={
                  <View style={{ flexDirection: 'row' }}>
                    <IconButton
                      icon="pencil"
                      variant="plain"
                      label={named(t('active.editSet'), s)}
                      ref={openerRef(s.id)}
                      disabled={busy}
                      onPress={() => {
                        const openForm = () => {
                          setEditing({ set: s, values: toForm(s), problems: [] });
                          AccessibilityInfo.announceForAccessibility(named(t('active.editSet'), s));
                        };
                        if (editDirty) confirmDiscard(openForm);
                        else openForm();
                      }}
                    />
                    <IconButton
                      icon="trash"
                      variant="danger"
                      label={named(t('active.deleteSet'), s)}
                      disabled={busy}
                      onPress={() => confirmRemoveSet(s)}
                    />
                  </View>
                }
              />
            ))}
        </List>
      ))}

      {editing ? (
        <View style={{ gap: theme.spacing.space2 }}>
          <AppText ref={headingRef} accessibilityRole="header">
            {t('active.editSet')}
          </AppText>
          <SetFields
            values={editing.values}
            problems={editing.problems}
            onChange={(values) => setEditing({ ...editing, values })}
            onSubmit={() => (busy ? undefined : saveEdit())}
          />
          <Button label={t('action.saveChanges')} disabled={busy} onPress={saveEdit} />
          <Button variant="secondary" label={t('action.cancel')} onPress={() => setEditing(null)} />
        </View>
      ) : null}

      {message ? <StatusBanner tone="error" message={message} /> : null}

      {/* Task 743 mount point: SessionCoaching in client mode, passed by the route file (notes and the client's comments). */}
      <LeaveScope value={slot.hold}>{coaching}</LeaveScope>

      <Button
        variant="dangerSoft"
        icon="trash"
        label={t('session.delete')}
        disabled={busy}
        onPress={() => setConfirmDelete(true)}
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
    </Screen>
  );
}
