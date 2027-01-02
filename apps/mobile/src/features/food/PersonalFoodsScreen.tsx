// SCR-072 Personal foods (web: food/ui/PersonalFoodsScreen.tsx; F-099, with the F-030 servings): the own foods and the
// form that creates one. The basis and the unit are never preselected (D-301, D-302), Save stays blocked until the basis
// is chosen, a refused value shows the model's field error (QG-15). One held operation id per save (ADR-010).
import { EMPTY_PERSONAL_FOOD, PERSONAL_FOOD_BASES, personalFoodMessage } from '@reps/app-core/food-forms';
import { t, type MessageKey } from '@reps/i18n';
import {
  foodPersonalFoods,
  foodServings,
  validatePersonalFood,
  type PersonalFood,
  type PersonalFoodDraft,
  type PersonalFoodError,
  type PersonalFoodField,
  type PersonalFoodInput,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Card,
  ChoiceGroup,
  ConfirmDialog,
  HeroImage,
  Icon,
  Screen,
  Surface,
  TextButton,
  TextField,
  MIN_TARGET,
  useTheme,
} from '@reps/ui-native';
import { tS4 } from '@reps/i18n/screens-s4';
import { useCallback, useState, useRef, type ComponentRef } from 'react';
import { FlatList, Pressable, View, TextInput } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { FEATURE_F_020, FEATURE_F_028, FEATURE_F_030, FEATURE_F_044, FEATURE_F_099 } from '../feature-constants.ts';
import { NoteLine } from './NoteLine.tsx';
import { LogServing } from './LogServing.tsx';
import { RecipeTabs } from './RecipeTabs.tsx';
import { ServingControls } from './ServingControls.tsx';
import { BASIS_KEY, energyText, UNIT_KEY, UNITS } from './shared.ts';
import { useHeldCommand } from './use-held-command.ts';
import { LoadingLine } from '../ui.tsx';

const MACROS = [
  ['proteinPerBasis', 'food.personal.protein'],
  ['fatPerBasis', 'food.personal.fat'],
  ['carbohydratePerBasis', 'food.personal.carbohydrate'],
] as const;

export function PersonalFoodsScreen() {
  const { accountId, online, zone, today } = useJournalContext();
  if (accountId === null) return null;
  return <PersonalFoods key={accountId} accountId={accountId} online={online} zone={zone} today={today} />;
}

function PersonalFoods({
  accountId,
  online,
  zone,
  today,
}: {
  accountId: AccountId;
  online: boolean;
  zone: IanaZone;
  today: CivilDate;
}) {
  const theme = useTheme();
  const readFoods = useCallback(() => foodPersonalFoods.listPersonalFoods({ accountId }), [accountId]);
  const [foods, reload] = useLoad(readFoods, { key: accountId, onUnauthenticated: strengthRoutes.signIn });
  const readServings = useCallback(() => foodServings.listServings({ accountId }), [accountId]);
  const [servingLoad, reloadServings] = useLoad(readServings, { key: FEATURE_F_030 ? accountId : null });
  // A read that has not answered, or failed, is not "no servings" (QG-15).
  const servingRows = servingLoad.status === 'ready' ? servingLoad.value : null;
  const [draft, setDraft] = useState<PersonalFoodDraft>(EMPTY_PERSONAL_FOOD);
  const [errors, setErrors] = useState<Partial<Record<PersonalFoodField, MessageKey>>>({});
  const listRef = useRef<FlatList<PersonalFood>>(null);
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  // The food the form replaces; null while it creates one.
  const [editing, setEditing] = useState<PersonalFood | null>(null);
  const [removing, setRemoving] = useState<PersonalFood | null>(null);
  // The rows whose servings are open.
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const [listMessage, setListMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const { message, setMessage, busy, unconfirmed, submit } = useHeldCommand<PersonalFoodInput, PersonalFoodError>({
    key: pendingKey(accountId, 'food_save_personal_food', editing?.id ?? 'new'),
    send: (input, operationId) => foodPersonalFoods.savePersonalFood(input, { operationId, accountId }),
    failMessage: personalFoodMessage,
    savedKey: 'food.personal.saved',
    onSaved: () => {
      setDraft(EMPTY_PERSONAL_FOOD);
      setEditing(null);
      setErrors({});
      reload();
    },
  });

  const clean = editing ? draftOf(editing) : EMPTY_PERSONAL_FOOD;
  useConfirmLeave(
    (Object.keys({ ...clean, ...draft }) as (keyof PersonalFoodDraft)[]).some((k) => draft[k] !== clean[k]),
  );

  const update = (next: Partial<PersonalFoodDraft>): void => {
    if (unconfirmed) return; // the values stay as sent until the answer is known
    setMessage(null);
    setDraft((d) => ({ ...d, ...next }));
  };

  const checkedInput = (): PersonalFoodInput | null => {
    const checked = validatePersonalFood(draft);
    if (!checked.ok) {
      setErrors(Object.fromEntries(checked.error.map((p) => [p.field, p.messageKey])));
      setMessage({ tone: 'error', text: t('food.personal.invalid') });
      return null;
    }
    setErrors({});
    if (!online) {
      setMessage({ tone: 'error', text: t('error.offlineWrite') });
      return null;
    }
    return editing
      ? { ...checked.value, foodId: editing.id, baseRevision: editing.revision }
      : { ...checked.value, entryZone: zone };
  };

  const startEdit = (food: PersonalFood | null): void => {
    if (unconfirmed) return;
    setEditing(food);
    setDraft(food ? draftOf(food) : EMPTY_PERSONAL_FOOD);
    setErrors({});
    setMessage(null);
    if (!food) return;
    // The form sits below the list: bring it into view and put the cursor in the name.
    listRef.current?.scrollToEnd();
    nameRef.current?.focus();
  };

  const remove = async (food: PersonalFood): Promise<void> => {
    setRemoving(null);
    setListMessage(null);
    if (!online) return setListMessage({ tone: 'error', text: t('error.offlineWrite') });
    const input = { foodId: food.id, baseRevision: food.revision };
    const done = await runWithPending(
      pendingKey(accountId, 'food_delete_personal_food', food.id),
      input,
      (operationId) => foodPersonalFoods.deletePersonalFood(input, { operationId, accountId }),
    );
    if (!done.ok) {
      if (done.error.kind === 'unconfirmed') {
        return setListMessage({ tone: 'error', text: t('food.form.unconfirmed') });
      }
      setListMessage({ tone: 'error', text: t(personalFoodMessage(done.error)) });
    } else {
      if (editing?.id === food.id) startEdit(null);
      setListMessage({ tone: 'ok', text: t('food.personal.deleted') });
    }
    reload();
  };

  const error = (field: PersonalFoodField): { errorText?: string } => {
    const key = errors[field];
    return key ? { errorText: t(key) } : {};
  };

  // A FlatList, so a long list of foods is drawn a window at a time. Header and footer are elements, not components,
  // so a typed value keeps its focus across renders.
  return (
    <Screen>
      <FlatList
        ref={listRef}
        data={foods.status === 'ready' ? foods.value : []}
        keyExtractor={(food) => food.id}
        // The rows also draw the servings, which are read apart from the foods.
        extraData={[servingRows, online, opened]}
        contentContainerStyle={{ gap: theme.spacing.space4 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        ListHeaderComponent={
          <View style={{ gap: theme.spacing.space4 }}>
            <BackControl label={t('action.back')} onPress={foodRoutes.back} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
              <View style={{ flex: 1, gap: theme.spacing.space1 }}>
                <AppText variant="title" accessibilityRole="header">
                  {t('food.personal.title')}
                </AppText>
                <AppText color="muted">{t('food.personal.subtitle')}</AppText>
              </View>
              <HeroImage art="alimente-proprii" variant="thumb" />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing.space2 }}>
              <AppText accessibilityRole="header" size={18}>
                {t('food.personal.listLabel')}
              </AppText>
              {foods.status === 'ready' && foods.value.length > 0 ? (
                <AppText variant="caption" color="muted">
                  {t('food.personal.count', { count: String(foods.value.length) })}
                </AppText>
              ) : null}
            </View>
            <NoteLine note={listMessage} />
            {foods.status === 'loading' ? <LoadingLine /> : null}
            {foods.status === 'error' ? <RetryBlock error={foods.error} onRetry={reload} /> : null}
            {foods.status === 'ready' && foods.value.length === 0 ? (
              <AppText color="muted">{t('food.personal.empty')}</AppText>
            ) : null}
            {servingLoad.status === 'error' ? <RetryBlock error={servingLoad.error} onRetry={reloadServings} /> : null}
          </View>
        }
        renderItem={({ item: food }) => {
          const open = opened.has(food.id);
          const meta = t('food.personal.rowMeta', {
            energy: energyText(food.energyValue, food.energyUnit),
            basis: t(BASIS_KEY[food.basis]),
          });
          return (
            <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing.space2 }}>
                {/* The drawn row; a press opens the servings under it. */}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={[food.name, meta].join(', ')}
                  accessibilityState={{ expanded: open }}
                  disabled={!FEATURE_F_030}
                  onPress={() =>
                    setOpened((prev) => {
                      const next = new Set(prev);
                      if (!next.delete(food.id)) next.add(food.id);
                      return next;
                    })
                  }
                  style={{
                    flexGrow: 1,
                    flexShrink: 1,
                    flexBasis: 120,
                    minHeight: MIN_TARGET,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: theme.spacing.space2,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <AppText weight="700">{food.name}</AppText>
                    <AppText variant="caption" color="muted">
                      {meta}
                    </AppText>
                  </View>
                  {/* The cue that the row opens, as on the web. */}
                  {FEATURE_F_030 ? (
                    <Icon name={open ? 'chevron-up' : 'chevron-down'} color={theme.colors.muted} />
                  ) : null}
                </Pressable>
                <Button
                  label={t('food.personal.edit')}
                  accessibilityLabel={t('food.personal.editName', { name: food.name })}
                  variant="secondary"
                  onPress={() => startEdit(food)}
                />
                <Button
                  label={t('food.personal.delete')}
                  accessibilityLabel={t('food.personal.deleteName', { name: food.name })}
                  variant="dangerSoft"
                  onPress={() => setRemoving(food)}
                />
              </View>
              {/* Hidden, not unmounted: a typed serving survives a close. */}
              <View style={{ gap: theme.spacing.space2, display: open ? 'flex' : 'none' }}>
                {FEATURE_F_030 ? (
                  <ServingControls
                    food={food}
                    list={servingRows?.filter((row) => row.foodId === food.id) ?? null}
                    accountId={accountId}
                    online={online}
                    onSaved={reloadServings}
                    renderLog={(serving) => (
                      <LogServing
                        food={food}
                        serving={serving}
                        accountId={accountId}
                        online={online}
                        today={today}
                        zone={zone}
                      />
                    )}
                  />
                ) : null}
              </View>
            </Surface>
          );
        }}
        ListFooterComponent={
          <View style={{ gap: theme.spacing.space4 }}>
            <Card title={editing ? t('food.personal.editTitle') : t('food.personal.formTitle')}>
              <TextField
                ref={nameRef}
                label={t('food.personal.name')}
                value={draft.name}
                editable={!unconfirmed}
                onChangeText={(name) => update({ name })}
                {...error('name')}
              />
              <ChoiceGroup
                legend={t('food.personal.basis')}
                value={draft.basis}
                layout="segmented"
                options={PERSONAL_FOOD_BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
                disabled={unconfirmed}
                onChange={(basis) => update({ basis })}
                {...error('basis')}
              />
              <TextField
                label={t('food.personal.energyValue')}
                value={draft.energyValue}
                keyboardType="decimal-pad"
                editable={!unconfirmed}
                onChangeText={(energyValue) => update({ energyValue })}
                {...error('energyValue')}
              />
              <ChoiceGroup
                legend={t('food.personal.energyUnit')}
                value={draft.energyUnit}
                layout="segmented"
                options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
                disabled={unconfirmed}
                onChange={(energyUnit) => update({ energyUnit })}
                {...error('energyUnit')}
              />
              {MACROS.map(([field, label]) => (
                <TextField
                  key={field}
                  label={t(label)}
                  value={draft[field]}
                  keyboardType="decimal-pad"
                  editable={!unconfirmed}
                  onChangeText={(value) => update({ [field]: value })}
                  {...error(field)}
                />
              ))}
              {FEATURE_F_028 ? (
                <TextField
                  label={t('food.personal.code')}
                  value={draft.code ?? ''}
                  keyboardType="number-pad"
                  editable={!unconfirmed}
                  onChangeText={(code) => update({ code })}
                  {...error('code')}
                />
              ) : null}
              <NoteLine note={message} />
              {draft.basis === null ? <AppText color="muted">{t('food.personal.basisNeeded')}</AppText> : null}
              <Button
                label={unconfirmed ? t('action.retry') : t('food.personal.save')}
                disabled={busy || draft.basis === null}
                onPress={() => submit(checkedInput)}
              />
              {editing && !unconfirmed ? (
                <Button label={t('food.personal.cancelEdit')} variant="secondary" onPress={() => startEdit(null)} />
              ) : null}
            </Card>
            <RecipeTabs current="foods" />
            {FEATURE_F_020 && FEATURE_F_044 && FEATURE_F_099 ? (
              <TextButton label={tS4('received.link')} onPress={foodRoutes.received} />
            ) : null}
          </View>
        }
      />
      <ConfirmDialog
        open={removing !== null}
        title={t('food.personal.deleteTitle')}
        body={t('food.personal.deleteBody', { name: removing?.name ?? '' })}
        confirmLabel={t('food.personal.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          if (removing) void remove(removing);
        }}
        onCancel={() => setRemoving(null)}
      />
    </Screen>
  );
}

/** A stored food as typed values; the product code stays in the payload even while F-028 hides its field. */
function draftOf(food: PersonalFood): PersonalFoodDraft {
  const typed = (value: string | undefined): string => value?.replace('.', ',') ?? '';
  return {
    name: food.name,
    basis: food.basis,
    energyUnit: food.energyUnit,
    energyValue: typed(food.energyValue),
    proteinPerBasis: typed(food.proteinPerBasis),
    fatPerBasis: typed(food.fatPerBasis),
    carbohydratePerBasis: typed(food.carbohydratePerBasis),
    ...(food.code ? { code: food.code } : {}),
  };
}
