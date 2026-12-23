// SCR-062 Activity (Task 88, Epic 127 PF-034; ADR-030, C-ST-30..C-ST-33): the owner's activity entries for one day as a
// list with an add and edit form. Owner-only: there is no trainer path (ADR-030 Decision 2). The form checks the values
// with `validateActivity` (D-514) and shows each problem next to its field; the server's Invalid answer shows the same
// way. Saves are one command with an operation id kept across an unconfirmed answer (BR-019), a stale revision shows the
// conflict panel (BR-020), a delete has Undo (D-342). No calorie estimate and no activity kind list: both are open
// (ADR-030, Question 53). The copy is in its own table (ro-activity.ts) loaded with this chunk (QG-18, D-481).
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { formatCivilDate, formatDecimal, t, type MessageKey } from '@reps/i18n';
import { tActivity, tActivityText } from '@reps/i18n/activity';
import type { Decimal } from '@reps/shared/decimal';
import { civilDateAt, type CivilDate } from '@reps/shared/time';
import {
  Button,
  ConfirmDialog,
  ConflictPanel,
  DateStepper,
  EmptyState,
  FieldError,
  ListRow,
  LoadingState,
  TextField,
  useToast,
  useDocumentTitle,
  focusFirstInvalid,
  uniqueNames,
  useFocusAfterRemoval,
} from '../../../ui-kit/index.ts';
import type { ActivityServer } from '@reps/domain-strength/data';
import {
  activityProblemKey,
  activityProblemMax,
  validateActivity,
  type ActivityEntry,
  type ActivityError,
  type ActivityField,
  type ActivityFormValues,
  type ActivityProblem,
} from '@reps/domain-strength/model';
import { baseCommandMessage, inputText, type StrengthContext } from './shared.tsx';
import './strength.css';

/** The text of a problem; a too-long problem names its limit (A10-8). */
function problemText(problem: ActivityProblem): string {
  const max = activityProblemMax(problem);
  return tActivityText(
    activityProblemKey(problem),
    max === null ? undefined : { max: formatDecimal(String(max) as Decimal) },
  );
}

type Values = {
  date: string;
  kind: string;
  minutes: string;
  seconds: string;
  distance: string;
  steps: string;
  note: string;
};

type Form = { editing: ActivityEntry | null; values: Values; problems: ActivityProblem[] };
/** The save cycle of the form (SM-4): the status line of the form shows it. */
type Save =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'unconfirmed'; retry: () => void }
  | { kind: 'conflict' }
  | { kind: 'error'; messageKey: MessageKey };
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
 * The duration the form sends, in seconds, as text for `validateActivity`: minutes and seconds combined when both are
 * whole numbers; anything else is passed on as typed so the validator names the problem (never clamped, ADR-012).
 */
export function durationText(minutes: string, seconds: string): string {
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

const isField = (field: string): field is ActivityField =>
  ['activityDate', 'kind', 'durationSeconds', 'distanceM', 'steps', 'note', 'measures'].includes(field);

/** The message of a command error that has no field of its own (main table keys only). */
function commandMessage(error: CommandError<ActivityError>): MessageKey {
  return baseCommandMessage(error) ?? 'error.generic';
}

export function ActivityScreen({ ctx, server }: { ctx: StrengthContext; server: ActivityServer }): ReactElement {
  const { accountId, now, zone } = ctx;
  const toast = useToast();
  const today = civilDateAt(now(), zone);
  const [date, setDate] = useState<CivilDate>(today);
  // The read is kept with the day it answers for, so a day change shows "loading" until its own answer arrives.
  const [read, setRead] = useState<{ day: CivilDate; result: ActivityEntry[] | 'failed' } | null>(null);
  const entries: ActivityEntry[] | 'loading' | 'failed' = read && read.day === date ? read.result : 'loading';
  const [form, setForm] = useState<Form | null>(null);
  const [saveState, setSaveState] = useState<Save>({ kind: 'idle' });
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [confirm, setConfirm] = useState<ActivityEntry | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  useDocumentTitle(tActivity('activity.title'));
  const formRef = useRef<HTMLFormElement>(null);
  const problems = form?.problems;
  useEffect(() => {
    if (problems && problems.length > 0) focusFirstInvalid(formRef.current);
  }, [problems]);

  const load = useCallback(
    async (day: CivilDate) => {
      const answer = await server.listActivities(day, day);
      if (!answer.ok && answer.error.kind === 'unauthenticated') ctx.sessionEnded();
      setRead({ day, result: answer.ok ? answer.value : 'failed' });
    },
    [server, ctx],
  );

  useEffect(() => {
    let live = true;
    void server.listActivities(date, date).then((answer) => {
      if (!live) return;
      if (!answer.ok && answer.error.kind === 'unauthenticated') ctx.sessionEnded();
      setRead({ day: date, result: answer.ok ? answer.value : 'failed' });
    });
    return () => {
      live = false;
    };
    // ctx is rebuilt by the shell; only the day and the server decide a reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server, date]);

  // Opening the form focuses its first field; closing it returns focus to the button that opened it.
  const addButton = useRef<HTMLButtonElement>(null);
  const watchRemoval = useFocusAfterRemoval();
  const formFor = form ? (form.editing?.id ?? 'new') : null;
  const openedFor = useRef<string | null>(null);
  useEffect(() => {
    const before = openedFor.current;
    openedFor.current = formFor;
    if (formFor) {
      formRef.current?.querySelector('input')?.focus();
    } else if (before) {
      const edit = document.querySelector<HTMLButtonElement>(`[data-activity="${before}"] button`);
      (edit ?? addButton.current)?.focus();
    }
  }, [formFor]);

  const open = (editing: ActivityEntry | null) => {
    setMessage(null);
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
    const checked = validateActivity(toFormValues(current.values));
    if (!checked.ok) return setForm({ ...current, problems: checked.error });
    const entry = checked.value;
    const target = current.editing;
    const revision = baseRevision ?? target?.revision ?? 0;
    const key = pendingKey(accountId, target ? 'revise' : 'log', target?.id ?? 'new');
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
      toast.show({ text: tActivity('activity.saved'), tone: 'ok' });
      if (done.value.activityDate === date) await load(date);
      else setDate(done.value.activityDate);
      return;
    }
    const error = done.error;
    if (error.kind === 'unconfirmed') {
      setSaveState({ kind: 'unconfirmed', retry: () => void submit(current, baseRevision) });
      return;
    }
    if (error.kind === 'stale_revision') {
      setSaveState({ kind: 'conflict' });
      setConflict({ current: error.current, mine: current.values });
      return;
    }
    if (error.kind === 'invalid' && isField(error.field)) {
      setSaveState({ kind: 'idle' });
      setForm({ ...current, problems: [{ kind: 'invalid', field: error.field, code: error.code }] });
      return;
    }
    if (error.kind === 'not_found') {
      close();
      setMessage(tActivity('activity.notFound'));
      await load(date);
      return;
    }
    if (error.kind === 'unauthenticated') ctx.sessionEnded();
    setSaveState({ kind: 'error', messageKey: commandMessage(error) });
  };

  const remove = async (entry: ActivityEntry) => {
    watchRemoval(document.querySelector(`[data-activity="${entry.id}"]`), () => addButton.current);
    setConfirm(null);
    setMessage(null);
    const done = await runWithPending(
      pendingKey(accountId, 'delete', entry.id),
      { rev: entry.revision },
      (operationId) =>
        server.setActivityDeleted(
          { activityId: entry.id, baseRevision: entry.revision, deleted: true },
          { operationId, accountId },
        ),
    );
    if (!done.ok) {
      if (done.error.kind === 'unauthenticated') ctx.sessionEnded();
      setMessage(done.error.kind === 'stale_revision' ? t('conflict.title') : t(commandMessage(done.error)));
      if (done.error.kind === 'stale_revision') await load(date);
      return;
    }
    await load(date);
    toast.show({
      text: tActivity('activity.deleted'),
      tone: 'info',
      action: {
        label: t('action.undoDelete'),
        onPress: () =>
          void runWithPending(
            pendingKey(accountId, 'undo', done.value.id),
            { rev: done.value.revision },
            (operationId) =>
              server.setActivityDeleted(
                { activityId: done.value.id, baseRevision: done.value.revision, deleted: false },
                { operationId, accountId },
              ),
          ).then((back) => {
            if (back.ok) void load(date);
            else setMessage(t(commandMessage(back.error)));
          }),
      },
    });
  };

  const set = (patch: Partial<Values>) => form && setForm({ ...form, values: { ...form.values, ...patch } });
  const problemOf = (...fields: ActivityField[]): string | undefined => {
    const found = form?.problems.find((p) => fields.includes(p.field));
    return found ? problemText(found) : undefined;
  };
  const measuresProblem = problemOf('measures');
  // "Give a duration, a distance or a step count" is written once and belongs to each of those fields.
  const measures = measuresProblem ? { invalid: true, describedBy: 'activity-measures-error' } : {};
  const names = uniqueNames(Array.isArray(entries) ? entries.map((entry) => entry.kind) : []);
  const locked = saveState.kind === 'saving' || saveState.kind === 'unconfirmed';

  return (
    <section className="strength">
      <h1 tabIndex={-1} className="screen__title">
        {tActivity('activity.title')}
      </h1>
      <p>{tActivity('activity.intro')}</p>
      <DateStepper mode="day" value={date} today={today} onChange={setDate} />
      {!form ? (
        <Button variant="primary" onPress={() => open(null)} buttonRef={addButton}>
          {tActivity('activity.add')}
        </Button>
      ) : null}
      {message ? (
        <p className="field__error" role="alert">
          {message}
        </p>
      ) : null}
      {form ? (
        <form
          ref={formRef}
          className="strength__card"
          aria-labelledby="activity-form-title"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!locked) void submit(form);
          }}
        >
          <h2 id="activity-form-title">
            {tActivity(form.editing ? 'activity.form.editTitle' : 'activity.form.newTitle')}
          </h2>
          <TextField
            label={tActivity('activity.field.date')}
            type="date"
            value={form.values.date}
            onChange={(v) => set({ date: v })}
            readOnly={locked}
            {...(problemOf('activityDate') ? { error: problemOf('activityDate') as string } : {})}
          />
          <TextField
            label={tActivity('activity.field.kind')}
            value={form.values.kind}
            onChange={(v) => set({ kind: v })}
            readOnly={locked}
            {...(problemOf('kind') ? { error: problemOf('kind') as string } : {})}
          />
          <TextField
            label={tActivity('activity.field.minutes')}
            {...measures}
            inputMode="numeric"
            value={form.values.minutes}
            onChange={(v) => set({ minutes: v })}
            readOnly={locked}
            hint={tActivity('activity.measuresHint')}
            {...(problemOf('durationSeconds') ? { error: problemOf('durationSeconds') as string } : {})}
          />
          <TextField
            label={tActivity('activity.field.seconds')}
            {...measures}
            inputMode="numeric"
            value={form.values.seconds}
            onChange={(v) => set({ seconds: v })}
            readOnly={locked}
          />
          <TextField
            label={tActivity('activity.field.distance')}
            {...measures}
            inputMode="decimal"
            value={form.values.distance}
            onChange={(v) => set({ distance: v })}
            readOnly={locked}
            {...(problemOf('distanceM') ? { error: problemOf('distanceM') as string } : {})}
          />
          <TextField
            label={tActivity('activity.field.steps')}
            {...measures}
            inputMode="numeric"
            value={form.values.steps}
            onChange={(v) => set({ steps: v })}
            readOnly={locked}
            {...(problemOf('steps') ? { error: problemOf('steps') as string } : {})}
          />
          {measuresProblem ? <FieldError id="activity-measures-error" message={measuresProblem} /> : null}
          <TextField
            label={tActivity('activity.field.note')}
            multiline
            value={form.values.note}
            onChange={(v) => set({ note: v })}
            readOnly={locked}
            {...(problemOf('note') ? { error: problemOf('note') as string } : {})}
          />
          {conflict ? (
            <ConflictPanel
              current={<p>{[conflict.current.kind, measuresText(conflict.current)].filter(Boolean).join(' · ')}</p>}
              mine={<p>{typedText(conflict.mine)}</p>}
              onReapply={() => {
                setConflict(null);
                setSaveState({ kind: 'idle' });
                void submit(form, conflict.current.revision);
              }}
              onDrop={() => {
                setConflict(null);
                open(conflict.current);
                void load(date);
              }}
            />
          ) : null}
          <div className="save-status" role="status">
            {saveState.kind === 'saving' ? <span aria-busy="true">{t('state.saving')}</span> : null}
            {saveState.kind === 'unconfirmed' ? (
              <>
                <span>{t('state.unconfirmed')}</span>
                <Button variant="secondary" onPress={saveState.retry}>
                  {t('action.retry')}
                </Button>
              </>
            ) : null}
            {saveState.kind === 'error' ? <span>{t(saveState.messageKey)}</span> : null}
          </div>
          <div className="strength__links">
            <Button variant="primary" type="submit" busy={saveState.kind === 'saving'}>
              {t(form.editing ? 'action.saveChanges' : 'action.save')}
            </Button>
            <Button variant="secondary" onPress={close}>
              {t('action.cancel')}
            </Button>
          </div>
        </form>
      ) : null}
      <h2>{tActivity('activity.listTitle')}</h2>
      {entries === 'loading' ? <LoadingState rows={2} /> : null}
      {entries === 'failed' ? (
        <p role="alert">
          {tActivity('activity.loadFailed')}{' '}
          <Button variant="text" onPress={() => void load(date)}>
            {t('action.retry')}
          </Button>
        </p>
      ) : null}
      {Array.isArray(entries) && entries.length === 0 ? <EmptyState text={tActivity('activity.empty')} /> : null}
      {Array.isArray(entries) && entries.length > 0 ? (
        <ul className="strength__list">
          {entries.map((entry, index) => (
            <li key={entry.id} data-activity={entry.id}>
              <ListRow
                title={entry.kind}
                meta={[measuresText(entry), entry.note ?? ''].filter(Boolean).join(' · ')}
                trailing={
                  <>
                    <Button
                      variant="text"
                      onPress={() => open(entry)}
                      accessibleName={t('a11y.itemAction', { action: t('action.edit'), item: names[index] ?? '' })}
                    >
                      {t('action.edit')}
                    </Button>
                    <Button
                      variant="text"
                      onPress={() => setConfirm(entry)}
                      accessibleName={t('a11y.itemAction', { action: t('action.delete'), item: names[index] ?? '' })}
                    >
                      {t('action.delete')}
                    </Button>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      ) : null}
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
    </section>
  );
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
