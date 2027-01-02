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
import { formatCivilDate, LOCALE, t, uniqueNames } from '@reps/i18n';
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
  Icon,
  MIN_TARGET,
  Screen,
  StatusBanner,
  TextButton,
  TextField,
  useTheme,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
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

  const row = (item: PlanDayItem, index: number) => {
    const name = names.get(item.id) ?? item.label;
    const action = (key: 'plan.item.done' | 'plan.item.skipped' | 'plan.own.edit' | 'plan.own.delete') =>
      tS1('plan.item.action', { action: tS1(key), item: name });
    const done = item.state === 'done';
    const skipped = item.state === 'skipped';
    const state = item.state === 'planned' ? tS1('plan.item.todo') : tS1(`plan.item.${item.state}`);
    const kindName = tS1(`plan.item.${item.kind}`);
    // A planned line says its kind, name and state, as drawn; a hand-added one is just its name.
    const line =
      item.planId === null
        ? item.label
        : tS1('plan.item.line', {
            item: item.label === kindName ? kindName : `${kindName} · ${item.label}`,
            state: state.toLocaleLowerCase(LOCALE),
          });
    return (
      <View
        key={item.id}
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: theme.spacing.space2,
          borderTopWidth: index === 0 ? 0 : 1,
          borderTopColor: theme.colors.cardBorder,
        }}
      >
        {editing?.id === item.id ? (
          <View style={{ width: '100%', gap: theme.spacing.space2 }}>
            <TextField
              label={tS1('plan.add.label')}
              value={editing.label}
              maxLength={PLAN_DAY_LABEL_MAX}
              onChangeText={(value) => setEditing({ id: item.id, label: value, error: null })}
              {...(editing.error ? { errorText: editing.error } : {})}
            />
            <Button label={tS1('plan.own.save')} onPress={() => rename(item)} />
            <Button variant="secondary" label={tS1('plan.own.cancel')} onPress={() => setEditing(null)} />
          </View>
        ) : null}
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={action('plan.item.done')}
          accessibilityHint={tS1('plan.item.status', { kind: kindName, state: tS1(`plan.item.${item.state}`) })}
          accessibilityState={{ checked: done }}
          onPress={() => void mark(item, 'done')}
          style={{
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: 160,
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.space4,
            minHeight: MIN_TARGET,
          }}
        >
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: done ? theme.colors.brand : theme.colors.controlBorder,
              backgroundColor: done ? theme.colors.brand : theme.colors.surface200,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {done ? <Icon name="check" color={theme.colors.brandInk} /> : null}
          </View>
          {editing?.id === item.id ? null : (
            <Text
              style={{
                flexShrink: 1,
                fontFamily: 'Inter',
                fontSize: theme.text.body.fontSize,
                lineHeight: theme.text.body.lineHeight,
                color: done ? theme.colors.muted : theme.colors.ink,
                textDecorationLine: done ? 'line-through' : 'none',
              }}
            >
              {line}
            </Text>
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action('plan.item.skipped')}
          accessibilityState={{ selected: skipped }}
          onPress={() => void mark(item, 'skipped')}
          style={{
            minHeight: MIN_TARGET,
            minWidth: MIN_TARGET,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: theme.spacing.space2,
            borderRadius: theme.radius.pill,
            backgroundColor: skipped ? `${theme.colors.brand}2e` : 'transparent',
          }}
        >
          <AppText weight="600" color={skipped ? 'focus' : 'muted'}>
            {tS1('plan.item.skipped')}
          </AppText>
        </Pressable>
        {item.planId === null ? (
          <>
            <TextButton
              label={tS1('plan.own.edit')}
              accessibilityLabel={action('plan.own.edit')}
              onPress={() => setEditing({ id: item.id, label: item.label, error: null })}
            />
            <TextButton
              tone="danger"
              label={tS1('plan.own.delete')}
              accessibilityLabel={action('plan.own.delete')}
              onPress={() => setDeleting(item)}
            />
          </>
        ) : null}
      </View>
    );
  };

  const section = {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.space2,
  } as const;
  const pill = {
    alignSelf: 'flex-start',
    paddingHorizontal: theme.spacing.space4,
    paddingVertical: theme.spacing.space1,
    borderRadius: theme.radius.pill,
    backgroundColor: `${theme.colors.brand}2e`,
  } as const;
  const doneCount = String(planned.filter((i) => i.state === 'done').length);

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
          <View style={{ flex: 1, gap: theme.spacing.space1 }}>
            <View style={pill}>
              <AppText variant="caption" color="focus" weight="600">
                {formatCivilDate(date, 'long')}
              </AppText>
            </View>
            <AppText accessibilityRole="header" variant="title">
              {tS1('plan.today.title')}
            </AppText>
            <AppText color="muted">{tS1('plan.today.subtitle')}</AppText>
          </View>
          <HeroImage art="lista-de-azi" variant="thumb" />
        </View>
      </Card>
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {load.status === 'loading' && items === null ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {items && items.length === 0 ? <AppText color="muted">{tS1('plan.today.empty')}</AppText> : null}
      {planned.length > 0 ? (
        <Card>
          <View style={section}>
            <AppText accessibilityRole="header" size={18}>
              {tS1('plan.today.list')}
            </AppText>
            <View
              accessible
              accessibilityLabel={tS1('plan.today.progress', { done: doneCount, total: String(planned.length) })}
              style={pill}
            >
              <AppText color="focus" weight="600">
                {[doneCount, planned.length].join(' / ')}
              </AppText>
            </View>
          </View>
          {planned.map(row)}
        </Card>
      ) : null}
      {own.length > 0 ? (
        <Card>
          <View style={section}>
            <AppText accessibilityRole="header" size={18}>
              {tS1('plan.own.title')}
            </AppText>
            <AppText variant="caption" color="muted">
              {tS1('plan.own.count', { count: String(own.length) })}
            </AppText>
          </View>
          {own.map(row)}
        </Card>
      ) : null}
      <Card>
        <AppText accessibilityRole="header" size={18}>
          {tS1('plan.add.title')}
        </AppText>
        <ChoiceGroup
          layout="chips"
          legend={tS1('plan.add.kind')}
          value={kind}
          options={PLAN_DAY_KINDS.map((k) => ({ value: k, label: tS1(`plan.item.${k}`) }))}
          onChange={setKind}
        />
        <TextField
          label={tS1('plan.add.label')}
          placeholder={tS1('plan.add.placeholder')}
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
