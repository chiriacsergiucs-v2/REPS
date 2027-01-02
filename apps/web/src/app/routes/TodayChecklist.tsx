// The Today checklist (Task 448, PT-837; SCR-146, RT-110): the day's planned meals and workouts, each marked done or
// skipped, plus items added by hand (Question 123). Online only: an offline press is refused with the shared message.
// The list is reread after every write, so it shows what the database holds.
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { formatCivilDate, t, uniqueNames } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { tS1 } from '@reps/i18n/screens-s1';
import { pendingKey, runWithPending } from '@reps/backend';
import type { AccountId } from '@reps/shared/ids';
import {
  foodPlanDays,
  PLAN_DAY_KINDS,
  PLAN_DAY_LABEL_MAX,
  togglePlanDayItem,
  validatePlanDayLabel,
  type FoodPlanDays,
  type PlanDayItem,
  type PlanDayKind,
} from '@reps/domain-food';
import {
  Button,
  ChoiceGroup,
  ConfirmDialog,
  EmptyState,
  focusFirstInvalid,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  TextField,
  useLoad,
  HeroImage,
} from '../../ui-kit/index.ts';
import { BackButton } from '../BackButton.tsx';
import { PATHS } from '../routes.ts';
import { useServices } from '../services.tsx';
import { useToday } from '../use-today.ts';
import './today-checklist.css';

function refusal(error: { kind: string; code?: string }): string {
  const shared = baseCommandMessage(error);
  if (shared) return t(shared);
  if (error.kind === 'stale_revision') return tS1('plan.error.stale');
  if (error.kind === 'not_found') return tS1('plan.error.notFound');
  if (error.kind === 'unconfirmed') return tS1('plan.error.unconfirmed');
  if (error.kind === 'invalid' && error.code === 'too_long') return tS1('plan.error.labelTooLong');
  if (error.kind === 'invalid' && error.code === 'required') return tS1('plan.error.label');
  return t('error.generic');
}

export function TodayChecklist({ data = foodPlanDays }: { data?: FoodPlanDays }): ReactElement | null {
  const { account, now, data: services } = useServices();
  const date = useToday(now, services.zone);
  if (!account) return null;
  return (
    <div className="screen today-checklist">
      <BackButton parent={PATHS.journal} />
      <div className="card">
        <div className="screen-header">
          <div className="screen-header__text">
            <ScreenTitle>{tS1('plan.today.title')}</ScreenTitle>
            <p>{formatCivilDate(date, 'long')}</p>
          </div>
          <HeroImage art="lista-de-azi" variant="thumb" />
        </div>
      </div>
      <Day key={account.id + '|' + date} data={data} accountId={account.id} date={date} />
    </div>
  );
}

function Day({
  data,
  accountId,
  date,
}: {
  data: FoodPlanDays;
  accountId: AccountId;
  date: Parameters<FoodPlanDays['listDay']>[0]['date'];
}): ReactElement {
  const [load, reload] = useLoad(useCallback(() => data.listDay({ accountId, date }), [data, accountId, date]));
  // The last list read, kept while it is read again, so the pressed button stays on screen and keeps the focus.
  const [items, setItems] = useState<PlanDayItem[] | null>(null);
  const [seen, setSeen] = useState(load);
  if (seen !== load) {
    setSeen(load);
    if (load.status === 'ready') setItems(load.value);
  }
  const [message, setMessage] = useState<string | null>(null);
  const [kind, setKind] = useState<PlanDayKind>('meal');
  const [label, setLabel] = useState('');
  const [labelError, setLabelError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<{ id: string; label: string; error: string | null } | null>(null);
  const [deleting, setDeleting] = useState<PlanDayItem | null>(null);
  // Items with a write on its way: a second press would report a false conflict.
  const writing = useRef(new Set<string>());

  const mark = async (item: PlanDayItem, pressed: 'done' | 'skipped') => {
    if (writing.current.has(item.id)) return;
    writing.current.add(item.id);
    setMessage(null);
    const change = togglePlanDayItem(item, pressed);
    const saved = await runWithPending(
      pendingKey(accountId, 'food_set_plan_day_item_state', item.id),
      change,
      (operationId) => data.setState(change, { operationId, accountId }),
    );
    writing.current.delete(item.id);
    if (saved.ok) setItems((held) => held?.map((i) => (i.id === item.id ? { ...i, ...saved.value } : i)) ?? held);
    else setMessage(refusal(saved.error));
    reload();
  };

  const rename = async (item: PlanDayItem) => {
    if (!editing || writing.current.has(item.id)) return;
    const checked = validatePlanDayLabel(editing.label);
    if (!checked.ok) return setEditing({ ...editing, error: refusal(checked.error) });
    writing.current.add(item.id);
    setMessage(null);
    const change = { itemId: item.id, baseRevision: item.revision, label: checked.value };
    const saved = await runWithPending(
      pendingKey(accountId, 'food_update_plan_day_item', item.id, checked.value),
      change,
      (operationId) => data.updateItem(change, { operationId, accountId }),
    );
    writing.current.delete(item.id);
    if (saved.ok) {
      setItems((held) => held?.map((i) => (i.id === item.id ? { ...i, ...saved.value } : i)) ?? held);
      setEditing(null);
    } else setMessage(refusal(saved.error));
    reload();
  };

  const remove = async (item: PlanDayItem) => {
    setDeleting(null);
    if (writing.current.has(item.id)) return;
    writing.current.add(item.id);
    setMessage(null);
    const ref = { itemId: item.id, baseRevision: item.revision };
    const saved = await runWithPending(
      pendingKey(accountId, 'food_delete_plan_day_item', item.id),
      ref,
      (operationId) => data.deleteItem(ref, { operationId, accountId }),
    );
    writing.current.delete(item.id);
    if (saved.ok) setItems((held) => held?.filter((i) => i.id !== item.id) ?? held);
    else setMessage(refusal(saved.error));
    reload();
  };

  const add = async (form: HTMLFormElement) => {
    setMessage(null);
    const checked = validatePlanDayLabel(label);
    if (!checked.ok) {
      setLabelError(refusal(checked.error));
      setTimeout(() => focusFirstInvalid(form), 0);
      return;
    }
    setLabelError(null);
    const input = { date, kind, label: checked.value };
    setAdding(true);
    const saved = await runWithPending(
      pendingKey(accountId, 'food_add_plan_day_item', date, kind, checked.value),
      input,
      (operationId) => data.addItem(input, { operationId, accountId }),
    );
    setAdding(false);
    if (!saved.ok) return setMessage(refusal(saved.error));
    setLabel('');
    reload();
  };

  const all = items ?? [];
  const names = new Map(uniqueNames(all.map((item) => item.label)).map((name, i) => [all[i]?.id, name]));
  const planned = all.filter((item) => item.planId !== null);
  const own = all.filter((item) => item.planId === null);

  const row = (item: PlanDayItem): ReactElement => {
    const name = names.get(item.id) ?? item.label;
    const action = (key: 'plan.own.edit' | 'plan.own.delete') =>
      tS1('plan.item.action', { action: tS1(key), item: name });
    return (
      <li key={item.id} className="today-checklist__item">
        {editing?.id === item.id ? (
          <form
            noValidate
            className="today-checklist__edit"
            onSubmit={(event) => {
              event.preventDefault();
              void rename(item);
            }}
          >
            <TextField
              label={tS1('plan.add.label')}
              value={editing.label}
              maxLength={PLAN_DAY_LABEL_MAX}
              onChange={(value) => setEditing({ id: item.id, label: value, error: null })}
              {...(editing.error ? { error: editing.error } : {})}
            />
            <span className="today-checklist__actions">
              <Button variant="primary" type="submit">
                {tS1('plan.own.save')}
              </Button>
              <Button variant="secondary" onPress={() => setEditing(null)}>
                {tS1('plan.own.cancel')}
              </Button>
            </span>
          </form>
        ) : (
          <span className="today-checklist__label">{item.label}</span>
        )}
        <span className="today-checklist__status" role="status">
          {tS1('plan.item.status', {
            kind: tS1(`plan.item.${item.kind}`),
            state: tS1(`plan.item.${item.state}`),
          })}
        </span>
        <span className="today-checklist__actions">
          {(['done', 'skipped'] as const).map((state) => (
            <Button
              key={state}
              variant={item.state === state ? 'primary' : 'secondary'}
              pressed={item.state === state}
              accessibleName={tS1('plan.item.action', { action: tS1(`plan.item.${state}`), item: name })}
              onPress={() => void mark(item, state)}
            >
              {tS1(`plan.item.${state}`)}
            </Button>
          ))}
          {item.planId === null ? (
            <>
              <Button
                variant="secondary"
                accessibleName={action('plan.own.edit')}
                onPress={() => setEditing({ id: item.id, label: item.label, error: null })}
              >
                {tS1('plan.own.edit')}
              </Button>
              <Button variant="secondary" accessibleName={action('plan.own.delete')} onPress={() => setDeleting(item)}>
                {tS1('plan.own.delete')}
              </Button>
            </>
          ) : null}
        </span>
      </li>
    );
  };

  return (
    <>
      {message ? (
        <p role="alert" className="field__error">
          {message}
        </p>
      ) : null}
      {load.status === 'loading' && items === null ? <LoadingState rows={3} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {items && items.length === 0 ? <EmptyState text={tS1('plan.today.empty')} /> : null}
      {planned.length > 0 ? (
        <div className="card">
          <h2>{tS1('plan.today.list')}</h2>
          <p className="today-checklist__count">
            {tS1('plan.today.progress', {
              done: String(planned.filter((i) => i.state === 'done').length),
              total: String(planned.length),
            })}
          </p>
          <ul className="today-checklist__list" aria-label={tS1('plan.today.list')}>
            {planned.map(row)}
          </ul>
        </div>
      ) : null}
      {own.length > 0 ? (
        <div className="card">
          <h2>{tS1('plan.own.title')}</h2>
          <p className="today-checklist__count">{tS1('plan.own.count', { count: String(own.length) })}</p>
          <ul className="today-checklist__list" aria-label={tS1('plan.own.title')}>
            {own.map(row)}
          </ul>
        </div>
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        title={tS1('plan.own.deleteTitle', { item: deleting?.label ?? '' })}
        body={tS1('plan.own.deleteBody')}
        confirmLabel={tS1('plan.own.delete')}
        cancelLabel={tS1('plan.own.cancel')}
        tone="danger"
        onConfirm={() => {
          if (deleting) void remove(deleting);
        }}
        onCancel={() => setDeleting(null)}
      />
      <form
        noValidate
        className="card today-checklist__add"
        aria-labelledby="today-add"
        onSubmit={(event) => {
          event.preventDefault();
          if (!adding) void add(event.currentTarget);
        }}
      >
        <h2 id="today-add">{tS1('plan.add.title')}</h2>
        <ChoiceGroup
          legend={tS1('plan.add.kind')}
          value={kind}
          options={PLAN_DAY_KINDS.map((k) => ({ value: k, label: tS1(`plan.item.${k}`) }))}
          onChange={setKind}
        />
        <TextField
          label={tS1('plan.add.label')}
          value={label}
          maxLength={PLAN_DAY_LABEL_MAX}
          onChange={setLabel}
          {...(labelError ? { error: labelError } : {})}
        />
        <Button variant="primary" type="submit" busy={adding}>
          {tS1('plan.add.save')}
        </Button>
      </form>
    </>
  );
}
