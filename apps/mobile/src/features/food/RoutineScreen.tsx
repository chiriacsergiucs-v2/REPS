// SCR-068 Routine items (web: food/ui/RoutineScreen.tsx; F-031, closed while the feature is not selected): the list and the
// editor of the meals the suggestions card offers. Nothing is preselected (D-301); one held operation id per save
// (ADR-010); an item is switched off with "active", there is no delete.
import { t, type MessageKey } from '@reps/i18n';
import {
  foodRoutineItems,
  foodSuggestions,
  validateRoutineItem,
  type Basis,
  type EnergyUnit,
  type RoutineItem,
  type RoutineItemError,
  type RoutineItemProblems,
  type Weekday,
} from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Checkbox,
  ChoiceGroup,
  ErrorCaption,
  IconButton,
  ListRow,
  Screen,
  TextField,
} from '@reps/ui-native';
import { usePreventRemove } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { confirmDiscard } from '../confirm-discard.ts';
import { useLoad } from '../useLoad.ts';
import { baseCommandMessage, type Note } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { BASIS_KEY, UNIT_KEY, WEEKDAY_KEY, UNITS, BASES } from './shared.ts';
import { LoadingLine } from '../ui.tsx';
import { inputText } from '@reps/shared/decimal';

const WEEKDAYS: ReadonlyArray<Weekday> = [1, 2, 3, 4, 5, 6, 7];

type Form = {
  itemId?: Uuid;
  revision?: number;
  name: string;
  energy: string;
  unit: EnergyUnit | null;
  basis: Basis | null;
  portion: string;
  days: ReadonlySet<Weekday>;
  active: boolean;
  /** Something was typed or chosen since the editor opened. */
  dirty?: boolean;
};
const EMPTY: Form = { name: '', energy: '', unit: null, basis: null, portion: '', days: new Set(), active: true };

const fromItem = (item: RoutineItem): Form => ({
  itemId: item.id,
  ...(item.revision === undefined ? {} : { revision: item.revision }),
  name: item.foodName ?? '',
  energy: inputText(item.labelEnergyValue),
  unit: item.energyUnit,
  basis: item.basis,
  portion: inputText(item.portionQuantity),
  days: new Set(item.weekdays),
  active: item.active,
});

function failMessage(error: CommandError<RoutineItemError>): MessageKey {
  return baseCommandMessage(error) ?? (error.kind === 'stale_revision' ? 'conflict.title' : 'error.generic');
}

export function RoutineScreen({ itemId }: { itemId: Uuid | null }) {
  const { accountId, online, today } = useJournalContext();
  if (accountId === null) return null;
  return <Routines key={accountId} accountId={accountId} online={online} today={today} itemId={itemId} />;
}

type Errors = RoutineItemProblems;

function Routines(props: { accountId: AccountId; online: boolean; today: CivilDate; itemId: Uuid | null }) {
  const { accountId, online, today, itemId } = props;
  const opened = useRef(false);
  const [form, setForm] = useState<Form | null>(null);
  const read = useCallback(async () => {
    const result = await foodSuggestions.getRoutineSources({ date: today, accountId });
    // The editor opens once on the item the route names (the card's edit link).
    if (result.ok && itemId && !opened.current) {
      const wanted = result.value.items.find((i) => i.id === itemId);
      if (wanted) {
        opened.current = true;
        setForm(fromItem(wanted));
      }
    }
    return result;
  }, [accountId, today, itemId]);
  const [load, reload] = useLoad(read, { key: `${accountId}:${today}`, onUnauthenticated: strengthRoutes.signIn });
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const edit = (patch: Partial<Form>) => form && setForm({ ...form, ...patch, dirty: true });
  const discard = () => {
    if (inFlight.current) return;
    if (form?.dirty) confirmDiscard(() => setForm(null));
    else setForm(null);
  };
  // Android back closes the open editor, not the screen.
  usePreventRemove(form !== null, discard);

  const save = async (): Promise<void> => {
    if (!form || inFlight.current) return;
    const checked = validateRoutineItem(form);
    setErrors(checked.ok ? {} : checked.error);
    if (!checked.ok) return;
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const input = {
      ...(form.itemId ? { itemId: form.itemId } : {}),
      ...(form.revision === undefined ? {} : { baseRevision: form.revision }),
      ...(form.name.trim() === '' ? {} : { foodName: form.name.trim() }),
      ...checked.value,
      preparationState: 'not_stated' as const,
      active: form.active,
    };
    const done = await runWithPending(
      pendingKey(accountId, 'food_save_routine_item', form.itemId ?? 'new'),
      input,
      (operationId) => foodRoutineItems.saveRoutineItem(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      setMessage({ tone: 'error', text: t(failMessage(done.error)) });
      // The form holds the old revision: close it and read the list again.
      if (done.error.kind === 'stale_revision') {
        setForm(null);
        reload();
      }
      return;
    }
    setForm(null);
    reload();
  };

  const error = (field: keyof Errors): { errorText?: string } => {
    const key = errors[field];
    return key ? { errorText: t(key) } : {};
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {t('food.routine.title')}
      </AppText>
      <NoteLine note={message} />
      {form === null ? (
        <>
          {load.status === 'loading' ? <LoadingLine /> : null}
          {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
          {load.status === 'ready' && load.value.items.length === 0 ? (
            <AppText color="muted">{t('food.routine.empty')}</AppText>
          ) : null}
          {load.status === 'ready'
            ? load.value.items.map((item) => {
                const name = item.foodName ?? t('food.entry.unnamed');
                const days = item.weekdays.map((d) => t(WEEKDAY_KEY[d])).join(', ');
                return (
                  <ListRow
                    key={item.id}
                    title={[name, days].join(' · ')}
                    {...(item.active ? {} : { subtitle: t('food.routine.inactive') })}
                    trailing={
                      <IconButton
                        icon="pencil"
                        variant="plain"
                        label={t('food.suggestions.edit', { name })}
                        onPress={() => {
                          setErrors({});
                          setForm(fromItem(item));
                          AccessibilityInfo.announceForAccessibility(t('food.suggestions.edit', { name }));
                        }}
                      />
                    }
                  />
                );
              })
            : null}
          <Button
            label={t('food.routine.add')}
            onPress={() => {
              setErrors({});
              setForm(EMPTY);
              AccessibilityInfo.announceForAccessibility(t('food.routine.add'));
            }}
          />
        </>
      ) : (
        <>
          <AppText accessibilityRole="header">{t('food.routine.add')}</AppText>
          <TextField label={t('food.form.name')} value={form.name} onChangeText={(name) => edit({ name })} />
          <TextField
            label={t('food.form.value')}
            keyboardType="decimal-pad"
            value={form.energy}
            onChangeText={(energy) => edit({ energy })}
            {...error('energy')}
          />
          <ChoiceGroup
            legend={t('food.form.unit')}
            value={form.unit}
            options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
            onChange={(unit) => edit({ unit })}
            {...error('unit')}
          />
          <ChoiceGroup
            legend={t('food.form.basis')}
            value={form.basis}
            options={BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
            onChange={(basis) => edit({ basis })}
            {...error('basis')}
          />
          <TextField
            label={t('food.form.portion')}
            keyboardType="decimal-pad"
            value={form.portion}
            onChangeText={(portion) => edit({ portion })}
            {...error('portion')}
          />
          <AppText variant="caption" color="muted">
            {t('food.routine.weekdays')}
          </AppText>
          {WEEKDAYS.map((day) => (
            <Checkbox
              key={day}
              label={t(WEEKDAY_KEY[day])}
              checked={form.days.has(day)}
              onChange={(on) => {
                const days = new Set(form.days);
                if (on) days.add(day);
                else days.delete(day);
                edit({ days });
              }}
            />
          ))}
          {errors.days ? <ErrorCaption text={t(errors.days)} /> : null}
          <Checkbox label={t('food.routine.active')} checked={form.active} onChange={(active) => edit({ active })} />
          <Button label={t('action.save')} disabled={busy} onPress={() => void save()} />
          <Button variant="danger" label={t('food.form.discard')} onPress={discard} />
        </>
      )}
    </Screen>
  );
}
