// The Today checklist on the phone (web: routes/TodayChecklist.tsx; F-109, SCR-146): the day's planned meals and
// workouts, each marked done or skipped, and the hand-added items, which can also be renamed or deleted. Online only.
// The list is reread after every write, so it shows what the database holds.
import {
  foodPlanDays,
  PLAN_DAY_KINDS,
  PLAN_DAY_LABEL_MAX,
  togglePlanDayItem,
  validatePlanDayLabel,
  type PlanDayItem,
  type PlanDayKind,
} from '@reps/domain-food';
import { formatCivilDate, t, uniqueNames } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { tS1 } from '@reps/i18n/screens-s1';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Card,
  ChoiceGroup,
  ConfirmDialog,
  HeroImage,
  Screen,
  StatusBanner,
  TextField,
  useTheme,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { strengthRoutes } from '../routes.ts';
import { LoadingLine, Row } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';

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

export function TodayScreen() {
  const { accountId, online, today } = useJournalContext();
  if (accountId === null) return null;
  return <Day key={accountId + '|' + today} accountId={accountId} online={online} date={today} />;
}

function Day({ accountId, online, date }: { accountId: AccountId; online: boolean; date: CivilDate }) {
  const theme = useTheme();
  const read = useCallback(() => foodPlanDays.listDay({ accountId, date }), [accountId, date]);
  const [load, reload] = useLoad(read, { key: `${accountId}:${date}`, onUnauthenticated: strengthRoutes.signIn });
  // The last list read, kept while it is read again.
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

  /** One write per item at a time; offline presses are refused with the shared message. */
  const write = async (key: string, run: () => Promise<string | null>): Promise<void> => {
    if (writing.current.has(key)) return;
    if (!online) return setMessage(t('error.offlineWrite'));
    writing.current.add(key);
    setMessage(null);
    const refused = await run();
    writing.current.delete(key);
    if (refused) setMessage(refused);
    reload();
  };
  const replace = (next: PlanDayItem) =>
    setItems((held) => held?.map((i) => (i.id === next.id ? { ...i, ...next } : i)) ?? held);

  const mark = (item: PlanDayItem, pressed: 'done' | 'skipped') =>
    write(item.id, async () => {
      const change = togglePlanDayItem(item, pressed);
      const saved = await runWithPending(
        pendingKey(accountId, 'food_set_plan_day_item_state', item.id),
        change,
        (operationId) => foodPlanDays.setState(change, { operationId, accountId }),
      );
      if (!saved.ok) return refusal(saved.error);
      replace(saved.value);
      return null;
    });

  const rename = (item: PlanDayItem) => {
    if (!editing) return;
    const checked = validatePlanDayLabel(editing.label);
    if (!checked.ok) return setEditing({ ...editing, error: refusal(checked.error) });
    void write(item.id, async () => {
      const change = { itemId: item.id, baseRevision: item.revision, label: checked.value };
      const saved = await runWithPending(
        pendingKey(accountId, 'food_update_plan_day_item', item.id, checked.value),
        change,
        (operationId) => foodPlanDays.updateItem(change, { operationId, accountId }),
      );
      if (!saved.ok) return refusal(saved.error);
      replace(saved.value);
      setEditing(null);
      return null;
    });
  };

  const remove = (item: PlanDayItem) => {
    setDeleting(null);
    void write(item.id, async () => {
      const ref = { itemId: item.id, baseRevision: item.revision };
      const saved = await runWithPending(
        pendingKey(accountId, 'food_delete_plan_day_item', item.id),
        ref,
        (operationId) => foodPlanDays.deleteItem(ref, { operationId, accountId }),
      );
      if (!saved.ok) return refusal(saved.error);
      setItems((held) => held?.filter((i) => i.id !== item.id) ?? held);
      return null;
    });
  };

  const add = () => {
    const checked = validatePlanDayLabel(label);
    if (!checked.ok) return setLabelError(refusal(checked.error));
    setLabelError(null);
    void write('new', async () => {
      const input = { date, kind, label: checked.value };
      setAdding(true);
      const saved = await runWithPending(
        pendingKey(accountId, 'food_add_plan_day_item', date, kind, checked.value),
        input,
        (operationId) => foodPlanDays.addItem(input, { operationId, accountId }),
      );
      setAdding(false);
      if (!saved.ok) return refusal(saved.error);
      setLabel('');
      return null;
    });
  };

  const all = items ?? [];
  const names = new Map(uniqueNames(all.map((item) => item.label)).map((name, i) => [all[i]?.id, name]));
  const planned = all.filter((item) => item.planId !== null);
  const own = all.filter((item) => item.planId === null);

  const row = (item: PlanDayItem) => {
    const name = names.get(item.id) ?? item.label;
    const action = (key: 'plan.item.done' | 'plan.item.skipped' | 'plan.own.edit' | 'plan.own.delete') =>
      tS1('plan.item.action', { action: tS1(key), item: name });
    return (
      <View key={item.id} style={{ gap: theme.spacing.space2 }}>
        {editing?.id === item.id ? (
          <>
            <TextField
              label={tS1('plan.add.label')}
              value={editing.label}
              maxLength={PLAN_DAY_LABEL_MAX}
              onChangeText={(value) => setEditing({ id: item.id, label: value, error: null })}
              {...(editing.error ? { errorText: editing.error } : {})}
            />
            <Button label={tS1('plan.own.save')} onPress={() => rename(item)} />
            <Button variant="secondary" label={tS1('plan.own.cancel')} onPress={() => setEditing(null)} />
          </>
        ) : (
          <AppText>{item.label}</AppText>
        )}
        <AppText variant="caption" color="muted">
          {tS1('plan.item.status', {
            kind: tS1(`plan.item.${item.kind}`),
            state: tS1(`plan.item.${item.state}`),
          })}
        </AppText>
        <Row>
          {(['done', 'skipped'] as const).map((state) => (
            <Button
              key={state}
              variant={item.state === state ? 'primary' : 'secondary'}
              selected={item.state === state}
              label={tS1(`plan.item.${state}`)}
              accessibilityLabel={action(`plan.item.${state}`)}
              onPress={() => void mark(item, state)}
            />
          ))}
          {item.planId === null ? (
            <>
              <Button
                variant="secondary"
                label={tS1('plan.own.edit')}
                accessibilityLabel={action('plan.own.edit')}
                onPress={() => setEditing({ id: item.id, label: item.label, error: null })}
              />
              <Button
                variant="danger"
                label={tS1('plan.own.delete')}
                accessibilityLabel={action('plan.own.delete')}
                onPress={() => setDeleting(item)}
              />
            </>
          ) : null}
        </Row>
      </View>
    );
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: theme.spacing.space4,
        }}
      >
        <View style={{ flex: 1, gap: theme.spacing.space1 }}>
          <AppText accessibilityRole="header" variant="title">
            {tS1('plan.today.title')}
          </AppText>
          <AppText color="muted">{formatCivilDate(date, 'long')}</AppText>
        </View>
        <HeroImage art="lista-de-azi" variant="thumb" />
      </View>
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {load.status === 'loading' && items === null ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {items && items.length === 0 ? <AppText color="muted">{tS1('plan.today.empty')}</AppText> : null}
      {planned.length > 0 ? (
        <Card>
          <AppText accessibilityRole="header">{tS1('plan.today.list')}</AppText>
          <AppText variant="caption" color="muted">
            {tS1('plan.today.progress', {
              done: String(planned.filter((i) => i.state === 'done').length),
              total: String(planned.length),
            })}
          </AppText>
          {planned.map(row)}
        </Card>
      ) : null}
      {own.length > 0 ? (
        <Card>
          <AppText accessibilityRole="header">{tS1('plan.own.title')}</AppText>
          <AppText variant="caption" color="muted">
            {tS1('plan.own.count', { count: String(own.length) })}
          </AppText>
          {own.map(row)}
        </Card>
      ) : null}
      <Card>
        <AppText accessibilityRole="header">{tS1('plan.add.title')}</AppText>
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
          onChangeText={setLabel}
          {...(labelError ? { errorText: labelError } : {})}
        />
        <Button label={tS1('plan.add.save')} disabled={adding} onPress={add} />
      </Card>
      <ConfirmDialog
        open={deleting !== null}
        title={tS1('plan.own.deleteTitle', { item: deleting?.label ?? '' })}
        body={tS1('plan.own.deleteBody')}
        confirmLabel={tS1('plan.own.delete')}
        cancelLabel={tS1('plan.own.cancel')}
        tone="danger"
        onConfirm={() => {
          if (deleting) remove(deleting);
        }}
        onCancel={() => setDeleting(null)}
      />
    </Screen>
  );
}
