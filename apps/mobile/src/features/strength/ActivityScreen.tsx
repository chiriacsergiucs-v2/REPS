// The native activity screen (Task 88's SCR-062, Epic 127 PF-034; ADR-030, C-ST-30..C-ST-33): the athlete's activity entries for
// one day as a list with an add and edit form. Owner-only: there is no trainer path (ADR-030 Decision 2). The form checks the
// values with `validateActivity` (D-514) and shows each problem next to its field; the server's Invalid answer shows the same
// way. A save is one command with an operation id kept across an unconfirmed answer (`runWithPending`, BR-019), a stale
// revision shows the conflict panel (BR-020), a delete has Undo (D-342). No calorie estimate and no activity kind list: both
// are open (ADR-030, Question 53). The copy is the web's own table (`@reps/i18n/activity`, proposed there for the copy review;
// no text is added here). The date of an entry is chosen with a day stepper; it was never typed, so the native date picker
// (DateField, Question 763) did not replace it.
// The activity adapter is loaded on first use, as on the web. Each day's list is kept with the account it answers for.
import { formatCivilDate, formatDecimal, t, type MessageKey } from '@reps/i18n';
import { tActivity, tActivityText } from '@reps/i18n/activity';
import {
  activityProblemKey,
  activityProblemMax,
  loadActivityServer,
  validateActivity,
  type ActivityEntry,
  type ActivityError,
  type ActivityField,
  type ActivityFormValues,
  type ActivityProblem,
  type ActivityServer,
} from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, Button, ConfirmDialog, ListRow, Screen, StatusBanner, TextField } from '@reps/ui-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { NoteField } from '../ui.tsx';
import { inputText } from './shared.ts';

/** The text of a problem; a too-long problem names its limit (A10-8). */
function problemMessage(problem: ActivityProblem): string {
  const max = activityProblemMax(problem);
  return tActivityText(activityProblemKey(problem), max === null ? undefined : { max: formatDecimal(String(max) as Decimal) });
}

type Values = {
  date: CivilDate;
  kind: string;
  minutes: string;
  seconds: string;
  distance: string;
  steps: string;
  note: string;
};
type Form = { editing: ActivityEntry | null; values: Values; problems: ActivityProblem[] };
type Save = { kind: 'idle' } | { kind: 'saving' } | { kind: 'unconfirmed' } | { kind: 'error'; messageKey: MessageKey };
type Conflict = { current: ActivityEntry; mine: Values };

const emptyValues = (date: CivilDate): Values => ({
  date,
  kind: '',
  minutes: '',
  seconds: '',
  distance: '',
  steps: '',
  note: '',
});

const valuesOf = (entry: ActivityEntry): Values => ({
  date: entry.activityDate,
  kind: entry.kind,
  minutes: entry.durationSeconds === null ? '' : String(Math.floor(entry.durationSeconds / 60)),
  seconds: entry.durationSeconds === null ? '' : String(entry.durationSeconds % 60),
  distance: entry.distanceM === null ? '' : inputText(entry.distanceM),
  steps: entry.steps === null ? '' : String(entry.steps),
  note: entry.note ?? '',
});

/**
 * The duration the form sends, in seconds, as text for `validateActivity`: minutes and seconds combined when both are whole
 * numbers; anything else is passed on as typed so the validator names the problem (never clamped, ADR-012).
 */
function durationText(minutes: string, seconds: string): string {
  const m = minutes.trim();
  const s = seconds.trim();
  if (m === '' && s === '') return '';
  const whole = (text: string) => /^\d+$/.test(text);
  if (m !== '' && !whole(m)) return m;
  if (s !== '' && !whole(s)) return s;
  return String((m === '' ? 0 : Number(m)) * 60 + (s === '' ? 0 : Number(s)));
}

const toFormValues = (v: Values): ActivityFormValues => ({
  activityDate: v.date,
  kind: v.kind,
  durationSeconds: durationText(v.minutes, v.seconds),
  distanceM: v.distance,
  steps: v.steps,
  note: v.note,
});

/** The measures of an entry as one line: duration, distance and steps, whichever are given. */
function measuresText(entry: Pick<ActivityEntry, 'durationSeconds' | 'distanceM' | 'steps'>): string {
  const parts: string[] = [];
  if (entry.durationSeconds !== null) {
    const m = Math.floor(entry.durationSeconds / 60);
    const s = entry.durationSeconds % 60;
    if (m > 0) parts.push(tActivity('activity.summary.minutes', { value: formatDecimal(String(m) as Decimal) }));
    if (s > 0 || m === 0) parts.push(tActivity('activity.summary.seconds', { value: String(s) }));
  }
  if (entry.distanceM !== null)
    parts.push(tActivity('activity.summary.distance', { value: formatDecimal(entry.distanceM) }));
  if (entry.steps !== null)
    parts.push(tActivity('activity.summary.steps', { value: formatDecimal(String(entry.steps) as Decimal) }));
  return parts.join(' · ');
}

/** The typed values as one line, as typed and not validated, for the "mine" side of the conflict panel. */
function typedText(v: Values): string {
  const parts = [v.kind.trim()];
  if (v.minutes.trim() !== '') parts.push(tActivity('activity.summary.minutes', { value: v.minutes.trim() }));
  if (v.seconds.trim() !== '') parts.push(tActivity('activity.summary.seconds', { value: v.seconds.trim() }));
  if (v.distance.trim() !== '') parts.push(tActivity('activity.summary.distance', { value: v.distance.trim() }));
  if (v.steps.trim() !== '') parts.push(tActivity('activity.summary.steps', { value: v.steps.trim() }));
  return parts.filter(Boolean).join(' · ');
}

const isField = (field: string): field is ActivityField =>
  ['activityDate', 'kind', 'durationSeconds', 'distanceM', 'steps', 'note', 'measures'].includes(field);

/** The message of a command error that has no field of its own (main table keys only). */
function commandMessage(error: CommandError<ActivityError>): MessageKey {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unauthenticated':
      return 'auth.expired';
    case 'consent_required':
      return 'consent.required';
    default:
      return 'error.generic';
  }
}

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

  if (accountId === null) return null;

  const open = (editing: ActivityEntry | null) => {
    setMessage(null);
    setUndo(null);
    setSaveState({ kind: 'idle' });
    setConflict(null);
    setForm({ editing, values: editing ? valuesOf(editing) : emptyValues(date), problems: [] });
  };

  const close = () => {
    setForm(null);
    setConflict(null);
    setSaveState({ kind: 'idle' });
  };

  const submit = async (current: Form, baseRevision?: number) => {
    if (!server) return;
    const checked = validateActivity(toFormValues(current.values));
    if (!checked.ok) return setForm({ ...current, problems: checked.error });
    if (!online) return setSaveState({ kind: 'error', messageKey: 'error.offlineWrite' });
    const entry = checked.value;
    const target = current.editing;
    const revision = baseRevision ?? target?.revision ?? 0;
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
    if (error.kind === 'invalid' && isField(error.field)) {
      setSaveState({ kind: 'idle' });
      return setForm({ ...current, problems: [{ kind: 'invalid', field: error.field, code: error.code }] });
    }
    if (error.kind === 'not_found') {
      close();
      setMessage(tActivity('activity.notFound'));
      return reload();
    }
    if (error.kind === 'unauthenticated') return strengthRoutes.signIn();
    setSaveState({ kind: 'error', messageKey: commandMessage(error) });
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
      return setMessage(done.error.kind === 'stale_revision' ? t('conflict.title') : t(commandMessage(done.error)));
    }
    reload();
    setUndo(done.value);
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
    setMessage(t(commandMessage(back.error)));
  };

  const set = (patch: Partial<Values>) => form && setForm({ ...form, values: { ...form.values, ...patch } });
  const problemText = (...fields: ActivityField[]): string | undefined => {
    const found = form?.problems.find((p) => fields.includes(p.field));
    return found ? problemMessage(found) : undefined;
  };
  const problemOf = (...fields: ActivityField[]): { errorText: string } | Record<string, never> => {
    const text = problemText(...fields);
    return text ? { errorText: text } : {};
  };
  const measuresProblem = form?.problems.find((p) => p.field === 'measures');
  const locked = saveState.kind === 'saving' || saveState.kind === 'unconfirmed';
  const list = entries.status === 'ready' ? entries.value : null;

  return (
    <Screen scroll>
      <AppText variant="title">{tActivity('activity.title')}</AppText>
      <AppText>{tActivity('activity.intro')}</AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Button variant="secondary" label={t('date.prevDay')} onPress={() => setDate(addDays(date, -1))} />
        <AppText accessibilityLiveRegion="polite">
          {formatCivilDate(date, date === today ? 'dayMonth' : 'long')}
        </AppText>
        <Button variant="secondary" label={t('date.nextDay')} onPress={() => setDate(addDays(date, 1))} />
      </View>
      {!form ? <Button label={tActivity('activity.add')} onPress={() => open(null)} /> : null}
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {undo ? (
        <ListRow
          title={tActivity('activity.deleted')}
          trailing={<Button variant="secondary" label={t('action.undoDelete')} onPress={() => void restore(undo)} />}
        />
      ) : null}
      {form ? (
        <View style={{ gap: 8 }}>
          <AppText accessibilityRole="header">
            {tActivity(form.editing ? 'activity.form.editTitle' : 'activity.form.newTitle')}
          </AppText>
          <AppText variant="caption" color="muted">
            {tActivity('activity.field.date')}
          </AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Button
              variant="secondary"
              label={t('date.prevDay')}
              disabled={locked}
              onPress={() => set({ date: addDays(form.values.date, -1) })}
            />
            <AppText accessibilityLiveRegion="polite">{formatCivilDate(form.values.date, 'long')}</AppText>
            <Button
              variant="secondary"
              label={t('date.nextDay')}
              disabled={locked}
              onPress={() => set({ date: addDays(form.values.date, 1) })}
            />
          </View>
          <TextField
            label={tActivity('activity.field.kind')}
            value={form.values.kind}
            editable={!locked}
            onChangeText={(kind) => set({ kind })}
            {...problemOf('kind')}
          />
          <TextField
            label={tActivity('activity.field.minutes')}
            value={form.values.minutes}
            keyboardType="number-pad"
            editable={!locked}
            onChangeText={(minutes) => set({ minutes })}
            {...problemOf('durationSeconds')}
          />
          <AppText variant="caption" color="muted">
            {tActivity('activity.measuresHint')}
          </AppText>
          <TextField
            label={tActivity('activity.field.seconds')}
            value={form.values.seconds}
            keyboardType="number-pad"
            editable={!locked}
            onChangeText={(seconds) => set({ seconds })}
          />
          <TextField
            label={tActivity('activity.field.distance')}
            value={form.values.distance}
            keyboardType="decimal-pad"
            editable={!locked}
            onChangeText={(distance) => set({ distance })}
            {...problemOf('distanceM')}
          />
          <TextField
            label={tActivity('activity.field.steps')}
            value={form.values.steps}
            keyboardType="number-pad"
            editable={!locked}
            onChangeText={(steps) => set({ steps })}
            {...problemOf('steps')}
          />
          {measuresProblem ? (
            <StatusBanner tone="error" message={problemMessage(measuresProblem)} />
          ) : null}
          <NoteField
            label={tActivity('activity.field.note')}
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
            <View style={{ gap: 8 }}>
              <StatusBanner tone="error" message={t('conflict.title')} />
              <AppText>{t('conflict.current')}</AppText>
              <AppText>{[conflict.current.kind, measuresText(conflict.current)].filter(Boolean).join(' · ')}</AppText>
              <AppText>{t('conflict.mine')}</AppText>
              <AppText>{typedText(conflict.mine)}</AppText>
              <Button
                label={t('conflict.reapply')}
                onPress={() => {
                  const base = conflict.current.revision;
                  setConflict(null);
                  void submit(form, base);
                }}
              />
              <Button
                variant="secondary"
                label={t('conflict.drop')}
                onPress={() => {
                  setConflict(null);
                  open(conflict.current);
                  reload();
                }}
              />
            </View>
          ) : null}
          {saveState.kind === 'saving' ? <AppText color="muted">{t('state.saving')}</AppText> : null}
          {saveState.kind === 'unconfirmed' ? <StatusBanner message={t('state.unconfirmed')} /> : null}
          {saveState.kind === 'error' ? <StatusBanner tone="error" message={t(saveState.messageKey)} /> : null}
          <Button
            label={t(
              form.editing ? 'action.saveChanges' : saveState.kind === 'unconfirmed' ? 'action.retry' : 'action.save',
            )}
            disabled={saveState.kind === 'saving'}
            onPress={() => void submit(form)}
          />
          <Button variant="secondary" label={t('action.cancel')} onPress={close} />
        </View>
      ) : null}
      <AppText accessibilityRole="header">{tActivity('activity.listTitle')}</AppText>
      {entries.status === 'loading' ? <AppText color="muted">{t('state.loading')}</AppText> : null}
      {entries.status === 'error' ? (
        <>
          <StatusBanner tone="error" message={tActivity('activity.loadFailed')} />
          <Button variant="secondary" label={t('action.retry')} onPress={reload} />
        </>
      ) : null}
      {list && list.length === 0 ? <AppText color="muted">{tActivity('activity.empty')}</AppText> : null}
      {list
        ? list.map((entry) => (
            <ListRow
              key={entry.id}
              title={entry.kind}
              subtitle={[measuresText(entry), entry.note ?? ''].filter(Boolean).join(' · ')}
              trailing={
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button variant="secondary" label={t('action.edit')} onPress={() => open(entry)} />
                  <Button variant="secondary" label={t('action.delete')} onPress={() => setConfirm(entry)} />
                </View>
              }
            />
          ))
        : null}
      <Button variant="secondary" label={t('action.back')} onPress={strengthRoutes.back} />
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
