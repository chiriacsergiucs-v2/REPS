// SCR-072 Personal foods (web: food/ui/PersonalFoodsScreen.tsx; F-099, with the F-030 servings): the own foods and the
// form that creates one. The basis and the unit are never preselected (D-301, D-302), Save stays blocked until the basis
// is chosen, a refused value shows the model's field error (QG-15). One held operation id per save (ADR-010).
import { t, type MessageKey } from '@reps/i18n';
import {
  foodPersonalFoods,
  foodServings,
  validatePersonalFood,
  type PersonalFoodBasis,
  type PersonalFoodDraft,
  type PersonalFoodError,
  type PersonalFoodField,
  type PersonalFoodInput,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { AppText, BackControl, Button, ChoiceGroup, Screen, Surface, TextField, useTheme } from '@reps/ui-native';
import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';
import { pendingKey, type CommandError } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { FEATURE_F_028, FEATURE_F_030 } from '../feature-constants.ts';
import { baseCommandMessage } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { LogServing } from './LogServing.tsx';
import { RecipeTabs } from './RecipeTabs.tsx';
import { ServingControls } from './ServingControls.tsx';
import { BASIS_KEY, energyText, UNIT_KEY, UNITS } from './shared.ts';
import { useHeldCommand } from './use-held-command.ts';
import { LoadingLine } from '../ui.tsx';

const BASES: ReadonlyArray<PersonalFoodBasis> = ['per_100_g', 'per_100_ml'];

const EMPTY_DRAFT: PersonalFoodDraft = {
  name: '',
  basis: null,
  energyUnit: null,
  energyValue: '',
  proteinPerBasis: '',
  fatPerBasis: '',
  carbohydratePerBasis: '',
  code: '',
};

const MACROS = [
  ['proteinPerBasis', 'food.personal.protein'],
  ['fatPerBasis', 'food.personal.fat'],
  ['carbohydratePerBasis', 'food.personal.carbohydrate'],
] as const;

function failMessage(error: CommandError<PersonalFoodError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  if (error.kind !== 'invalid') return 'error.generic';
  return 'code' in error && error.code === 'duplicate' && error.field === 'code'
    ? 'food.personal.code.duplicate'
    : 'food.personal.invalid';
}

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
  const [draft, setDraft] = useState<PersonalFoodDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Partial<Record<PersonalFoodField, MessageKey>>>({});
  const { message, setMessage, busy, unconfirmed, submit } = useHeldCommand<PersonalFoodInput, PersonalFoodError>({
    key: pendingKey(accountId, 'food_save_personal_food', 'new'),
    send: (input, operationId) => foodPersonalFoods.savePersonalFood(input, { operationId, accountId }),
    failMessage,
    savedKey: 'food.personal.saved',
    onSaved: () => {
      setDraft(EMPTY_DRAFT);
      setErrors({});
      reload();
    },
  });

  useConfirmLeave((Object.keys(EMPTY_DRAFT) as (keyof PersonalFoodDraft)[]).some((k) => draft[k] !== EMPTY_DRAFT[k]));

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
    return { ...checked.value, entryZone: zone };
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
        data={foods.status === 'ready' ? foods.value : []}
        keyExtractor={(food) => food.id}
        // The rows also draw the servings, which are read apart from the foods.
        extraData={[servingRows, online]}
        contentContainerStyle={{ gap: theme.spacing.space4 }}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        ListHeaderComponent={
          <View style={{ gap: theme.spacing.space4 }}>
            <BackControl label={t('action.back')} onPress={foodRoutes.back} />
            <AppText variant="title" accessibilityRole="header">
              {t('food.personal.title')}
            </AppText>
            <RecipeTabs current="foods" />
            {foods.status === 'loading' ? <LoadingLine /> : null}
            {foods.status === 'error' ? <RetryBlock error={foods.error} onRetry={reload} /> : null}
            {foods.status === 'ready' && foods.value.length === 0 ? (
              <AppText color="muted">{t('food.personal.empty')}</AppText>
            ) : null}
            {servingLoad.status === 'error' ? <RetryBlock error={servingLoad.error} onRetry={reloadServings} /> : null}
          </View>
        }
        renderItem={({ item: food }) => (
          <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
            <AppText>{food.name}</AppText>
            <AppText variant="caption" color="muted">
              {t('food.personal.rowMeta', {
                energy: energyText(food.energyValue, food.energyUnit),
                basis: t(BASIS_KEY[food.basis]),
              })}
            </AppText>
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
          </Surface>
        )}
        ListFooterComponent={
          <View style={{ gap: theme.spacing.space4 }}>
            <AppText accessibilityRole="header">{t('food.personal.formTitle')}</AppText>
            <TextField
              label={t('food.personal.name')}
              value={draft.name}
              editable={!unconfirmed}
              onChangeText={(name) => update({ name })}
              {...error('name')}
            />
            <ChoiceGroup
              legend={t('food.personal.basis')}
              value={draft.basis}
              options={BASES.map((b) => ({ value: b, label: t(BASIS_KEY[b]) }))}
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
          </View>
        }
      />
    </Screen>
  );
}
