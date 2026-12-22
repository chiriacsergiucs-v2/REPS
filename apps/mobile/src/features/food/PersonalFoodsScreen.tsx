// SCR-072 Personal foods (web: food/ui/PersonalFoodsScreen.tsx; F-099, with the F-030 servings): the own foods and the
// form that creates one. The basis and the unit are never preselected (D-301, D-302), Save stays blocked until the basis
// is chosen, a refused value shows the model's field error (QG-15). One held operation id per save (ADR-010).
import { t, type MessageKey } from '@reps/i18n';
import {
  foodPersonalFoods,
  foodServings,
  validatePersonalFood,
  type EnergyUnit,
  type PersonalFoodBasis,
  type PersonalFoodDraft,
  type PersonalFoodError,
  type PersonalFoodField,
  type PersonalFoodInput,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { IanaZone } from '@reps/shared/time';
import { AppText, Button, ChoiceGroup, Loading, Screen, Surface, TextField, useTheme } from '@reps/ui-native';
import { useCallback, useRef, useState } from 'react';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { FEATURE_F_030 } from '../feature-constants.ts';
import { baseCommandMessage, type Note } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { ServingControls } from './ServingControls.tsx';
import { BASIS_KEY, energyText, UNIT_KEY } from './shared.ts';

const BASES: ReadonlyArray<PersonalFoodBasis> = ['per_100_g', 'per_100_ml'];
const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];

const EMPTY_DRAFT: PersonalFoodDraft = {
  name: '',
  basis: null,
  energyUnit: null,
  energyValue: '',
  proteinPerBasis: '',
  fatPerBasis: '',
  carbohydratePerBasis: '',
};

const MACROS = [
  ['proteinPerBasis', 'food.personal.protein'],
  ['fatPerBasis', 'food.personal.fat'],
  ['carbohydratePerBasis', 'food.personal.carbohydrate'],
] as const;

function failMessage(error: CommandError<PersonalFoodError>): MessageKey {
  return baseCommandMessage(error) ?? (error.kind === 'invalid' ? 'food.personal.invalid' : 'error.generic');
}

export function PersonalFoodsScreen() {
  const { accountId, online, zone } = useJournalContext();
  if (accountId === null) return null;
  return <PersonalFoods key={accountId} accountId={accountId} online={online} zone={zone} />;
}

function PersonalFoods({ accountId, online, zone }: { accountId: AccountId; online: boolean; zone: IanaZone }) {
  const theme = useTheme();
  const readFoods = useCallback(() => foodPersonalFoods.listPersonalFoods({ accountId }), [accountId]);
  const [foods, reload] = useLoad(readFoods, { key: accountId, onUnauthenticated: strengthRoutes.signIn });
  const readServings = useCallback(() => foodServings.listServings({ accountId }), [accountId]);
  const [servingLoad, reloadServings] = useLoad(readServings, { key: FEATURE_F_030 ? accountId : null });
  const servingRows = servingLoad.status === 'ready' ? servingLoad.value : [];
  const [draft, setDraft] = useState<PersonalFoodDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Partial<Record<PersonalFoodField, MessageKey>>>({});
  const [message, setMessage] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const inFlight = useRef(false);
  const held = useRef<PersonalFoodInput | null>(null);

  const update = (next: Partial<PersonalFoodDraft>): void => {
    if (unconfirmed) return; // the values stay as sent until the answer is known
    setMessage(null);
    setDraft((d) => ({ ...d, ...next }));
  };

  const send = async (input: PersonalFoodInput): Promise<void> => {
    if (inFlight.current) return; // a double press never sends a second command
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const done = await runWithPending(pendingKey(accountId, 'food_save_personal_food', 'new'), input, (operationId) =>
      foodPersonalFoods.savePersonalFood(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind === 'unconfirmed') {
        setUnconfirmed(true); // Retry resends the same id and payload
        return setMessage({ tone: 'error', text: t('food.form.unconfirmed') });
      }
      held.current = null;
      setUnconfirmed(false);
      return setMessage({ tone: 'error', text: t(failMessage(done.error)) });
    }
    held.current = null;
    setUnconfirmed(false);
    setDraft(EMPTY_DRAFT);
    setErrors({});
    setMessage({ tone: 'ok', text: t('food.personal.saved') });
    reload();
  };

  const submit = (): void => {
    if (unconfirmed && held.current) return void send(held.current);
    const checked = validatePersonalFood(draft);
    if (!checked.ok) {
      setErrors(Object.fromEntries(checked.error.map((p) => [p.field, p.messageKey])));
      return setMessage({ tone: 'error', text: t('food.personal.invalid') });
    }
    setErrors({});
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    held.current = { ...checked.value, entryZone: zone };
    void send(held.current);
  };

  const error = (field: PersonalFoodField): { errorText?: string } => {
    const key = errors[field];
    return key ? { errorText: t(key) } : {};
  };

  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {t('food.personal.title')}
      </AppText>
      {foods.status === 'loading' ? <Loading label={t('state.loading')} /> : null}
      {foods.status === 'error' ? <RetryBlock error={foods.error} onRetry={reload} /> : null}
      {foods.status === 'ready' && foods.value.length === 0 ? (
        <AppText color="muted">{t('food.personal.empty')}</AppText>
      ) : null}
      {foods.status === 'ready'
        ? foods.value.map((food) => (
            <Surface key={food.id} style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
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
                  list={servingRows.filter((row) => row.foodId === food.id)}
                  accountId={accountId}
                  online={online}
                  onSaved={reloadServings}
                />
              ) : null}
            </Surface>
          ))
        : null}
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
      <NoteLine note={message} />
      {draft.basis === null ? <AppText color="muted">{t('food.personal.basisNeeded')}</AppText> : null}
      <Button
        label={unconfirmed ? t('action.retry') : t('food.personal.save')}
        disabled={busy || draft.basis === null}
        onPress={submit}
      />
    </Screen>
  );
}
