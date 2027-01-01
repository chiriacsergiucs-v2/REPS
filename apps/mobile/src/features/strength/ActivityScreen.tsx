// The native activity screen (Task 88's SCR-062, Epic 127 PF-034; ADR-030, C-ST-30..C-ST-33): the athlete's activity entries for
// one day as a list with an add and edit form. Owner-only: there is no trainer path (ADR-030 Decision 2). The form checks the
// values with `validateActivity` (D-514) and shows each problem next to its field; the server's Invalid answer shows the same
// way. A save is one command with an operation id kept across an unconfirmed answer (`runWithPending`, BR-019), a stale
// revision shows the conflict panel (BR-020), a delete has Undo (D-342). No calorie estimate and no activity kind list: both
// are open (ADR-030, Question 53). The copy is the web's own table (`@reps/i18n/activity`, proposed there for the copy review;
// no text is added here). The date of an entry is chosen with a day stepper; it was never typed, so the native date picker
// (DateField, Question 763) did not replace it.
// The activity adapter is loaded on first use, as on the web. Each day's list is kept with the account it answers for.
import { formatCivilDate, t, uniqueNames } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import {
  activityValuesOf,
  emptyActivityValues,
  loadActivityServer,
  toActivityFormValues,
  validateActivity,
  type ActivityEntry,
  type ActivityError,
  type ActivityField,
  type ActivityProblem,
  type ActivityServer,
  type ActivityValues,
} from '@reps/domain-strength';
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
  TextButton,
  TextField,
  useAnnounce,
  useFormFocus,
  useTheme,
  HeroImage,
  Icon,
  Surface,
} from '@reps/ui-native';
import { usePreventRemove } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { NoteField, LoadingLine } from '../ui.tsx';
import { activityProblemText, isActivityField, measuresText, typedText } from '@reps/app-core/activity';
import { ConflictPanel } from '../ConflictPanel.tsx';
import { activityMessage } from '@reps/app-core/strength';
import { confirmDiscard } from '../confirm-discard.ts';

type Values = ActivityValues<CivilDate>;

/** `baseRevision`: the revision chosen in the conflict panel, kept so a Retry sends the same save. */
type Form = {
  editing: ActivityEntry | null;
  values: Values;
  problems: ActivityProblem[];
  dirty?: boolean;
  baseRevision?: number;
};
type Save = { kind: 'idle' } | { kind: 'saving' } | { kind: 'unconfirmed' } | { kind: 'error'; message: string };
type Conflict = { current: ActivityEntry; mine: Values };

/** The activity adapter, loaded on first use; null until then. */
function useActivityServer(): ActivityServer | null {
  const [server, setServer] = useState<ActivityServer | null>(null);
  useEffect(() => {
    let live = true;
    void loadActivityServer().then((loaded) => live && setServer(loaded));
    return () => {
      live = false;
    };
  }, []);
  return server;
}

export function ActivityScreen() {
  const theme = useTheme();
  const { accountId, online, today } = useJournalContext();
  const server = useActivityServer();
  const [date, setDate] = useState<CivilDate>(today);
  const [entries, reload] = useLoad(
    () =>
      server ? server.listActivities(date, date) : Promise.resolve({ ok: true as const, value: [] as ActivityEntry[] }),
    {
      key: accountId === null || server === null ? null : `${accountId}|activity|${date}`,
      onUnauthenticated: strengthRoutes.signIn,
    },
  );
  const [form, setForm] = useState<Form | null>(null);
  const [saveState, setSaveState] = useState<Save>({ kind: 'idle' });
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [confirm, setConfirm] = useState<ActivityEntry | null>(null);
  const [undo, setUndo] = useState<ActivityEntry | null>(null);
  const writing = useRef(false); // one undo or delete at a time: a second tap would send the same change under a new id
  const [message, setMessage] = useState<string | null>(null);

  useAnnounce(saveState.kind === 'saving' ? t('state.saving') : null);
  const { headingRef, openerRef } = useFormFocus(form ? (form.editing?.id ?? 'new') : null);

  const close = () => {
    setForm(null);
    setConflict(null);
    setSaveState({ kind: 'idle' });
  };
  // Android back closes the open form, not the screen; typed values are dropped only after a yes.
  usePreventRemove(form !== null, () => {
    if (saveState.kind === 'saving') return;
    if (form?.dirty) confirmDiscard(close);
    else close();
  });

  if (accountId === null) return null;

  const open = (editing: ActivityEntry | null) => {
    setMessage(null);
    setUndo(null);
    setSaveState({ kind: 'idle' });
    setConflict(null);
    setForm({ editing, values: editing ? activityValuesOf(editing) : emptyActivityValues(date), problems: [] });
    // The form opens further down the screen than the press.
    AccessibilityInfo.announceForAccessibility(
      tActivity(editing ? 'activity.form.editTitle' : 'activity.form.newTitle'),
    );
  };

  const submit = async (current: Form) => {
    if (!server) return;
    const checked = validateActivity(toActivityFormValues(current.values));
    if (!checked.ok) return setForm({ ...current, problems: checked.error });
    if (!online) return setSaveState({ kind: 'error', message: t('error.offlineWrite') });
    const entry = checked.value;
    const target = current.editing;
    const revision = current.baseRevision ?? target?.revision ?? 0;
    const key = pendingKey(accountId, 'strength_activity', target ? 'revise' : 'log', target?.id ?? 'new');
    setSaveState({ kind: 'saving' });
    const done = await runWithPending<ActivityEntry, ActivityError>(
      key,
      target ? { id: target.id, revision, entry } : entry,
      (operationId) =>
        target
          ? server.reviseActivity({ activityId: target.id, baseRevision: revision, entry }, { operationId, accountId })
          : server.logActivity(entry, { operationId, accountId }),
    );
    if (done.ok) {
      close();
      if (done.value.activityDate === date) reload();
      else setDate(done.value.activityDate);
      return;
    }
    const error = done.error;
    if (error.kind === 'unconfirmed') return setSaveState({ kind: 'unconfirmed' });
    if (error.kind === 'stale_revision') {
      setSaveState({ kind: 'idle' });
      return setConflict({ current: error.current, mine: current.values });
    }
    if (error.kind === 'invalid' && isActivityField(error.field)) {
      setSaveState({ kind: 'idle' });
      return setForm({ ...current, problems: [{ kind: 'invalid', field: error.field, code: error.code }] });
    }
    if (error.kind === 'not_found') {
      close();
      setMessage(tActivity('activity.notFound'));
      return reload();
    }
    if (error.kind === 'unauthenticated') return strengthRoutes.signIn();
    setSaveState({ kind: 'error', message: t(activityMessage(error)) });
  };

  const remove = async (entry: ActivityEntry) => {
    if (!server || writing.current) return;
    setConfirm(null);
    setMessage(null);
    if (!online) return setMessage(t('error.offlineWrite'));
    const input = { activityId: entry.id, baseRevision: entry.revision, deleted: true };
    writing.current = true;
    let done;
    try {
      done = await runWithPending(
        pendingKey(accountId, 'strength_activity', 'delete', entry.id),
        input,
        (operationId) => server.setActivityDeleted(input, { operationId, accountId }),
      );
    } finally {
      writing.current = false;
    }
    if (!done.ok) {
      if (done.error.kind === 'unauthenticated') return strengthRoutes.signIn();
      if (done.error.kind === 'stale_revision') reload();
      return setMessage(done.error.kind === 'stale_revision' ? t('conflict.title') : t(activityMessage(done.error)));
    }
    reload();
    setUndo({ ...entry, ...done.value });
    AccessibilityInfo.announceForAccessibility(tActivity('activity.deleted'));
  };

  const restore = async (entry: ActivityEntry) => {
    if (!server || writing.current) return;
    setMessage(null);
    const input = { activityId: entry.id, baseRevision: entry.revision, deleted: false };
    writing.current = true;
    let back;
    try {
      back = await runWithPending(pendingKey(accountId, 'strength_activity', 'undo', entry.id), input, (operationId) =>
        server.setActivityDeleted(input, { operationId, accountId }),
      );
    } finally {
      writing.current = false;
    }
    if (back.ok) {
      setUndo(null);
      return reload();
    }
    setMessage(t(activityMessage(back.error)));
  };

  const set = (patch: Partial<Values>) =>
    form && setForm({ ...form, dirty: true, values: { ...form.values, ...patch } });
  const problemText = (...fields: ActivityField[]): string | undefined => {
    const found = form?.problems.find((p) => fields.includes(p.field));
    return found ? activityProblemText(found) : undefined;
  };
  const problemOf = (...fields: ActivityField[]): { errorText: string } | Record<string, never> => {
    const text = problemText(...fields);
    return text ? { errorText: text } : {};
  };
  const measuresProblem = form?.problems.find((p) => p.field === 'measures');
  const locked = saveState.kind === 'saving' || saveState.kind === 'unconfirmed';
  const list = entries.status === 'ready' ? entries.value : null;
  const names = uniqueNames((list ?? []).map((entry) => entry.kind));

  const card = { padding: theme.spacing.space4 };
  const half = { flex: 1 };
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
      <Surface style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4, ...card }}>
        <HeroImage art="activitate" variant="thumb" />
        <View style={{ flex: 1 }}>
          <AppText variant="title">{tActivity('activity.title')}</AppText>
          <AppText color="muted">{tActivity('activity.intro')}</AppText>
        </View>
      </Surface>
      <Surface style={{ padding: theme.spacing.space2 }}>
        <Stepper
          value={formatCivilDate(date, date === today ? 'dayMonth' : 'long')}
          previousLabel={t('date.prevDay')}
          nextLabel={t('date.nextDay')}
          onPrevious={() => setDate(addDays(date, -1))}
          onNext={() => setDate(addDays(date, 1))}
        />
      </Surface>
      {!form ? (
        <Button ref={openerRef('new')} icon="plus" label={tActivity('activity.add')} onPress={() => open(null)} />
      ) : null}
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {undo ? (
        <ListRow
          title={tActivity('activity.deleted')}
          trailing={<TextButton label={t('action.undoDelete')} onPress={() => void restore(undo)} />}
        />
      ) : null}
      {form ? (
        <Surface style={{ gap: theme.spacing.space2, ...card }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.space2 }}>
            <AppText ref={headingRef} accessibilityRole="header" size={18}>
              {tActivity(form.editing ? 'activity.form.editTitle' : 'activity.form.newTitle')}
            </AppText>
            <Icon name="clock" color={theme.colors.brand} />
          </View>
          <AppText variant="caption" color="muted">
            {tActivity('activity.field.date')}
          </AppText>
          <Stepper
            value={formatCivilDate(form.values.date, 'long')}
            previousLabel={t('date.prevDay')}
            nextLabel={t('date.nextDay')}
            previousDisabled={locked}
            nextDisabled={locked}
            onPrevious={() => set({ date: addDays(form.values.date, -1) })}
            onNext={() => set({ date: addDays(form.values.date, 1) })}
          />
          <TextField
            label={tActivity('activity.field.kind')}
            value={form.values.kind}
            editable={!locked}
            onChangeText={(kind) => set({ kind })}
            {...problemOf('kind')}
          />
          <View style={{ flexDirection: 'row', gap: theme.spacing.space2 }}>
            <View style={half}>
              <TextField
                label={tActivity('activity.field.minutes')}
                value={form.values.minutes}
                keyboardType="number-pad"
                editable={!locked}
                onChangeText={(minutes) => set({ minutes })}
                {...problemOf('durationSeconds')}
              />
            </View>
            <View style={half}>
              <TextField
                label={tActivity('activity.field.seconds')}
                value={form.values.seconds}
                keyboardType="number-pad"
                editable={!locked}
                onChangeText={(seconds) => set({ seconds })}
              />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: theme.spacing.space2 }}>
            <View style={half}>
              <TextField
                label={tActivity('activity.field.distance')}
                value={form.values.distance}
                keyboardType="decimal-pad"
                editable={!locked}
                onChangeText={(distance) => set({ distance })}
                {...problemOf('distanceM')}
              />
            </View>
            <View style={half}>
              <TextField
                label={tActivity('activity.field.steps')}
                value={form.values.steps}
                keyboardType="number-pad"
                editable={!locked}
                onChangeText={(steps) => set({ steps })}
                {...problemOf('steps')}
              />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: theme.spacing.space2 }}>
            <Icon name="info" color={theme.colors.brand} />
            <AppText variant="caption" color="muted">
              {tActivity('activity.measuresHint')}
            </AppText>
          </View>
          {measuresProblem ? <StatusBanner tone="error" message={activityProblemText(measuresProblem)} /> : null}
          <NoteField
            label={tAuditW4('activity.noteOptional')}
            value={form.values.note}
            editable={!locked}
            minLines={2}
            onChangeText={(note) => set({ note })}
            errorText={problemText('note')}
          />
          {problemText('activityDate') ? (
            <StatusBanner tone="error" message={problemText('activityDate') ?? ''} />
          ) : null}
          {conflict ? (
            <ConflictPanel
              onReapply={() => {
                const next = { ...form, baseRevision: conflict.current.revision };
                setForm(next);
                setConflict(null);
                void submit(next);
              }}
              onDrop={() => {
                setConflict(null);
                open(conflict.current);
                reload();
              }}
            >
              <AppText>{t('conflict.current')}</AppText>
              <AppText>{[conflict.current.kind, measuresText(conflict.current)].filter(Boolean).join(' · ')}</AppText>
              <AppText>{t('conflict.mine')}</AppText>
              <AppText>{typedText(conflict.mine)}</AppText>
            </ConflictPanel>
          ) : null}
          {saveState.kind === 'saving' ? <AppText color="muted">{t('state.saving')}</AppText> : null}
          {saveState.kind === 'unconfirmed' ? <StatusBanner message={t('state.unconfirmed')} /> : null}
          {saveState.kind === 'error' ? <StatusBanner tone="error" message={saveState.message} /> : null}
          <View style={{ flexDirection: 'row', gap: theme.spacing.space2 }}>
            <View style={half}>
              <Button
                label={t(
                  saveState.kind === 'unconfirmed'
                    ? 'action.retry'
                    : form.editing
                      ? 'action.saveChanges'
                      : 'action.save',
                )}
                disabled={saveState.kind === 'saving'}
                onPress={() => void submit(form)}
              />
            </View>
            <View style={half}>
              <Button
                variant="secondary"
                label={t('action.cancel')}
                disabled={saveState.kind === 'saving'}
                onPress={close}
              />
            </View>
          </View>
        </Surface>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.space2 }}>
        <AppText accessibilityRole="header" size={18}>
          {tActivity('activity.listTitle')}
        </AppText>
        {list && list.length > 0 ? <AppText color="muted">{String(list.length)}</AppText> : null}
      </View>
      {entries.status === 'loading' ? <LoadingLine /> : null}
      {entries.status === 'error' ? <RetryBlock text={tActivity('activity.loadFailed')} onRetry={reload} /> : null}
      {list && list.length === 0 ? <AppText color="muted">{tActivity('activity.empty')}</AppText> : null}
      <List>
        {list
          ? list.map((entry, index) => (
              <ListRow
                key={entry.id}
                icon="clock"
                title={[entry.kind, measuresText(entry)].filter(Boolean).join(' · ')}
                {...(entry.note ? { subtitle: entry.note } : {})}
                trailing={
                  <View style={{ flexDirection: 'row' }}>
                    <IconButton
                      icon="pencil"
                      ref={openerRef(entry.id)}
                      variant="plain"
                      label={t('a11y.itemAction', { action: t('action.edit'), item: names[index] ?? '' })}
                      // Locked: an unconfirmed save keeps its form, so a Retry sends the same command.
                      disabled={locked}
                      onPress={() => (form?.dirty ? confirmDiscard(() => open(entry)) : open(entry))}
                    />
                    <IconButton
                      icon="trash"
                      variant="danger"
                      label={t('a11y.itemAction', { action: t('action.delete'), item: names[index] ?? '' })}
                      onPress={() => setConfirm(entry)}
                    />
                  </View>
                }
              />
            ))
          : null}
      </List>
      <ConfirmDialog
        open={confirm !== null}
        title={tActivity('activity.deleteTitle')}
        {...(confirm ? { body: `${confirm.kind} · ${formatCivilDate(confirm.activityDate)}` } : {})}
        confirmLabel={tActivity('activity.deleteConfirm')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => confirm && void remove(confirm)}
        onCancel={() => setConfirm(null)}
      />
    </Screen>
  );
}
