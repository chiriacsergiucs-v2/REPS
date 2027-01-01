// SCR-062 Activity (Task 88, Epic 127 PF-034; ADR-030, C-ST-30..C-ST-33): the owner's activity entries for one day as a
// list with an add and edit form, drawn inline above the list. Owner-only: there is no trainer path (ADR-030 Decision 2). The form checks the values
// with `validateActivity` (D-514) and shows each problem next to its field; the server's Invalid answer shows the same
// way. Saves are one command with an operation id kept across an unconfirmed answer (BR-019), a stale revision shows the
// conflict panel (BR-020), a delete has Undo (D-342). No calorie estimate and no activity kind list: both are open
// (ADR-030, Question 53). The copy is in its own table (ro-activity.ts) loaded with this chunk (QG-18, D-481).
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import { civilDateAt, type CivilDate } from '@reps/shared/time';
import {
  Button,
  afterDialogClosed,
  ConfirmDialog,
  DiscardConfirm,
  useLeaveGuard,
  ConflictPanel,
  DateStepper,
  EmptyState,
  FieldError,
  LoadingState,
  TextField,
  useToast,
  useDocumentTitle,
  focusFirstInvalid,
  uniqueNames,
  useFocusAfterRemoval,
  ReadError,
  HeroImage,
  Icon,
} from '../../../ui-kit/index.ts';
import type { ActivityServer } from '@reps/domain-strength/data';
import {
  activityValuesOf,
  emptyActivityValues,
  toActivityFormValues,
  validateActivity,
  type ActivityEntry,
  type ActivityError,
  type ActivityField,
  type ActivityValues,
  type ActivityProblem,
} from '@reps/domain-strength/model';
import type { StrengthContext } from './shared.tsx';
import './strength.css';
import { activityMessage } from '@reps/app-core/strength';
import { activityProblemText, isActivityField, measuresText, typedText } from '@reps/app-core/activity';

const SEPARATOR = ' · ';

type Values = ActivityValues;

type Form = { editing: ActivityEntry | null; values: Values; problems: ActivityProblem[] };
/** The save cycle of the form (SM-4): the status line of the form shows it. */
type Save =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'unconfirmed'; retry: () => void }
  | { kind: 'conflict' }
  | { kind: 'error'; messageKey: MessageKey };
type Conflict = { current: ActivityEntry; mine: Values };

export function ActivityScreen({ ctx, server }: { ctx: StrengthContext; server: ActivityServer }): ReactElement {
  const { accountId, now, zone } = ctx;
  const toast = useToast();
  const today = civilDateAt(now(), zone);
  const [date, setDate] = useState<CivilDate>(today);
  // The day on screen now: an answer for a day left behind (a save that outlived a day change) is dropped.
  const shownDay = useRef(date);
  useEffect(() => {
    shownDay.current = date;
  }, [date]);
  // The read is kept with the day it answers for, so a day change shows "loading" until its own answer arrives.
  const [read, setRead] = useState<{ day: CivilDate; result: ActivityEntry[] | 'failed' } | null>(null);
  const entries: ActivityEntry[] | 'loading' | 'failed' = read && read.day === date ? read.result : 'loading';
  const [form, setForm] = useState<Form | null>(null);
  // The values as the form opened, to tell an untouched form from unsaved input.
  const [opening, setOpening] = useState('');
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const dirty = form !== null && JSON.stringify(form.values) !== opening;
  const release = useLeaveGuard(dirty, (proceed) => setLeaving(() => proceed));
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
      if (day !== shownDay.current) return;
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

  // Opening the form focuses the activity type, its first field; closing it returns focus to the button that opened it.
  const addButton = useRef<HTMLButtonElement>(null);
  const watchRemoval = useFocusAfterRemoval();
  const formFor = form ? (form.editing?.id ?? 'new') : null;
  const openedFor = useRef<string | null>(null);
  useEffect(() => {
    const before = openedFor.current;
    openedFor.current = formFor;
    if (formFor) {
      formRef.current?.querySelector<HTMLInputElement>('input:not([type="date"])')?.focus();
    } else if (before) {
      const edit = document.querySelector<HTMLButtonElement>(`[data-activity="${before}"] button`);
      (edit ?? addButton.current)?.focus();
    }
  }, [formFor]);

  const open = (editing: ActivityEntry | null) => {
    setMessage(null);
    setSaveState({ kind: 'idle' });
    setConflict(null);
    const values = editing ? activityValuesOf(editing) : emptyActivityValues<string>(date);
    setOpening(JSON.stringify(values));
    setForm({ editing, values, problems: [] });
  };

  /** Another entry's form replaces this one: typed input is dropped only on a yes. */
  const openAsking = (editing: ActivityEntry | null) => {
    if (dirty) setLeaving(() => () => open(editing));
    else open(editing);
  };

  const close = () => {
    setForm(null);
    setConflict(null);
    setSaveState({ kind: 'idle' });
  };

  const submit = async (current: Form, baseRevision?: number) => {
    const checked = validateActivity(toActivityFormValues(current.values));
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
      if (done.value.activityDate === shownDay.current) await load(shownDay.current);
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
    if (error.kind === 'invalid' && isActivityField(error.field)) {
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
    setSaveState({ kind: 'error', messageKey: activityMessage(error) });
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
      setMessage(done.error.kind === 'stale_revision' ? t('conflict.title') : t(activityMessage(done.error)));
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
            else setMessage(t(activityMessage(back.error)));
          }),
      },
    });
  };

  const set = (patch: Partial<Values>) => form && setForm({ ...form, values: { ...form.values, ...patch } });
  const problemOf = (...fields: ActivityField[]): string | undefined => {
    const found = form?.problems.find((p) => fields.includes(p.field));
    return found ? activityProblemText(found) : undefined;
  };
  const measuresProblem = problemOf('measures');
  // "Give a duration, a distance or a step count" is written once and belongs to each of those fields.
  const measures = measuresProblem ? { invalid: true, describedBy: 'activity-measures-error' } : {};
  const names = uniqueNames(Array.isArray(entries) ? entries.map((entry) => entry.kind) : []);
  const locked = saveState.kind === 'saving' || saveState.kind === 'unconfirmed';
  /** The form's Cancel: typed input is dropped only on a yes. */
  const cancel = () => {
    if (dirty) setLeaving(() => close);
    else close();
  };

  return (
    <section className="strength b13-activity">
      <div className="card">
        <div className="screen-header strength__header-lead">
          <HeroImage art="activitate" variant="thumb" />
          <div className="screen-header__text">
            <h1 tabIndex={-1} className="screen__title">
              {tActivity('activity.title')}
            </h1>
            <p className="strength__cue">{tActivity('activity.intro')}</p>
          </div>
        </div>
      </div>
      <DateStepper mode="day" value={date} today={today} onChange={setDate} />
      <div className="btn-group btn-group--stack">
        {/* The form's save button is the one solid button while the form is open. */}
        <Button variant={form ? 'secondary' : 'primary'} onPress={() => openAsking(null)} buttonRef={addButton}>
          <Icon name="plus" />
          {tActivity('activity.add')}
        </Button>
      </div>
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
          <div className="strength__block-head">
            <h2 id="activity-form-title">
              {tActivity(form.editing ? 'activity.form.editTitle' : 'activity.form.newTitle')}
            </h2>
            <span className="row__icon" aria-hidden="true">
              <Icon name="clock" />
            </span>
          </div>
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
          <div className="b13-activity__pair">
            <TextField
              label={tActivity('activity.field.minutes')}
              {...measures}
              inputMode="numeric"
              value={form.values.minutes}
              onChange={(v) => set({ minutes: v })}
              readOnly={locked}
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
          </div>
          <div className="b13-activity__pair">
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
          </div>
          <p className="b13-activity__hint">
            <Icon name="info" />
            <span>{tActivity('activity.measuresHint')}</span>
          </p>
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
          <div className="b13-activity__pair">
            <Button variant={conflict ? 'secondary' : 'primary'} type="submit" busy={saveState.kind === 'saving'}>
              {t(form.editing ? 'action.saveChanges' : 'action.save')}
            </Button>
            <Button
              variant="secondary"
              {...(saveState.kind === 'saving' ? { blockedReason: t('state.saving') } : {})}
              onPress={cancel}
            >
              {t('action.cancel')}
            </Button>
          </div>
        </form>
      ) : null}
      <div className="strength__block-head">
        <h2>{tActivity('activity.listTitle')}</h2>
        {Array.isArray(entries) && entries.length > 0 ? (
          <span className="strength__badge">{String(entries.length)}</span>
        ) : null}
      </div>
      <div className="card">
        {entries === 'loading' ? <LoadingState rows={2} /> : null}
        {entries === 'failed' ? (
          <ReadError text={tActivity('activity.loadFailed')} onRetry={() => void load(date)} />
        ) : null}
        {Array.isArray(entries) && entries.length === 0 ? <EmptyState text={tActivity('activity.empty')} /> : null}
        {Array.isArray(entries) && entries.length > 0 ? (
          <ul className="list">
            {entries.map((entry, index) => {
              const measured = measuresText(entry);
              return (
                <li key={entry.id} data-activity={entry.id}>
                  <div className="row">
                    <div className="row__main">
                      <span className="row__icon">
                        <Icon name="clock" />
                      </span>
                      <span className="row__text">
                        <span className="row__title">
                          <span>{entry.kind}</span>
                          {measured ? (
                            <>
                              {SEPARATOR}
                              <span>{measured}</span>
                            </>
                          ) : null}
                        </span>
                        {entry.note ? (
                          <>
                            {' '}
                            <span className="row__meta">{entry.note}</span>
                          </>
                        ) : null}
                      </span>
                    </div>
                    <div className="row__trailing">
                      <Button
                        variant="text"
                        onPress={() => openAsking(entry)}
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
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
      <DiscardConfirm
        open={leaving !== null}
        onKeep={() => setLeaving(null)}
        onDiscard={() => {
          const proceed = leaving;
          setLeaving(null);
          if (proceed)
            afterDialogClosed(() => {
              release();
              proceed();
            });
        }}
      />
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
