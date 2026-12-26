// The serving controls of a personal food (web: food/ui/ServingControls.tsx; F-030): the named servings of a food per
// 100 g, each with its energy, and the form that saves one. A food per 100 mL has none (mass only, nothing converted).
// One held operation id per save; an unconfirmed save locks the fields and Retry resends it (ADR-010).
import { t, type MessageKey } from '@reps/i18n';
import {
  foodServings,
  servingPortion,
  validateServing,
  type PersonalFood,
  type Serving,
  type ServingDraft,
  type ServingError,
  type ServingField,
  type ServingInput,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { AppText, Button, ListRow, TextField } from '@reps/ui-native';
import { Fragment, useState, type ReactNode } from 'react';
import { pendingKey, type CommandError } from '../../platform/journal.ts';
import { baseCommandMessage } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { decimalText, energyText } from './shared.ts';
import { useHeldCommand } from './use-held-command.ts';

const EMPTY: ServingDraft = { name: '', grams: '' };

function failMessage(error: CommandError<ServingError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'invalid':
      return 'food.serving.invalid';
    case 'not_found':
      return 'food.serving.notFound';
    default:
      return 'error.generic';
  }
}

export function ServingControls(props: {
  food: PersonalFood;
  /** The owner's servings of this food, oldest first; null until they are read. */
  list: ReadonlyArray<Serving> | null;
  accountId: AccountId;
  online: boolean;
  onSaved: () => void;
  /** The log control of one serving. */
  renderLog: (serving: Serving) => ReactNode;
}) {
  const { food, list, accountId, online, onSaved, renderLog } = props;
  const [draft, setDraft] = useState<ServingDraft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<ServingField, MessageKey>>>({});
  const { message, setMessage, busy, unconfirmed, submit } = useHeldCommand<ServingInput, ServingError>({
    key: pendingKey(accountId, 'food_save_serving', food.id),
    send: (input, operationId) => foodServings.saveServing(input, { operationId, accountId }),
    failMessage,
    savedKey: 'food.serving.saved',
    onSaved: () => {
      setDraft(EMPTY);
      setErrors({});
      onSaved();
    },
  });

  const checkedInput = (): ServingInput | null => {
    const checked = validateServing(draft);
    if (!checked.ok) {
      setErrors(Object.fromEntries(checked.error.map((p) => [p.field, p.messageKey])));
      setMessage({ tone: 'error', text: t('food.serving.invalid') });
      return null;
    }
    setErrors({});
    if (!online) {
      setMessage({ tone: 'error', text: t('error.offlineWrite') });
      return null;
    }
    return { foodId: food.id, ...checked.value };
  };

  const change = (next: Partial<ServingDraft>): void => {
    setMessage(null);
    setDraft((d) => ({ ...d, ...next }));
  };
  const error = (field: ServingField): { errorText?: string } => {
    const key = errors[field];
    return key ? { errorText: t(key) } : {};
  };

  // One form per food: the food names its fields and button.
  const named = (action: string) => t('a11y.itemAction', { action, item: food.name });

  return (
    <>
      <AppText accessibilityRole="header">{t('food.serving.title')}</AppText>
      {food.basis !== 'per_100_g' ? (
        <AppText variant="caption" color="muted">
          {t('food.serving.basis.mass_only')}
        </AppText>
      ) : (
        <>
          {list?.length === 0 ? (
            <AppText variant="caption" color="muted">
              {t('food.serving.empty')}
            </AppText>
          ) : null}
          {list?.map((serving) => {
            const portion = servingPortion(food, serving);
            return (
              <Fragment key={serving.id}>
                <ListRow
                  title={serving.name}
                  subtitle={
                    portion.ok
                      ? t('food.serving.rowMeta', {
                          grams: decimalText(serving.grams),
                          energy: energyText(portion.value.energyValue, portion.value.energyUnit),
                        })
                      : t(portion.error.messageKey)
                  }
                />
                {portion.ok ? renderLog(serving) : null}
              </Fragment>
            );
          })}
          <TextField
            label={t('food.serving.name')}
            accessibilityLabel={named(t('food.serving.name'))}
            value={draft.name}
            editable={!unconfirmed}
            onChangeText={(name) => change({ name })}
            {...error('name')}
          />
          <TextField
            label={t('food.serving.grams')}
            accessibilityLabel={named(t('food.serving.grams'))}
            value={draft.grams}
            keyboardType="decimal-pad"
            editable={!unconfirmed}
            onChangeText={(grams) => change({ grams })}
            {...error('grams')}
          />
          <NoteLine note={message} />
          <Button
            variant="secondary"
            label={unconfirmed ? t('action.retry') : t('food.serving.save')}
            accessibilityLabel={named(unconfirmed ? t('action.retry') : t('food.serving.save'))}
            disabled={busy}
            onPress={() => submit(checkedInput)}
          />
        </>
      )}
    </>
  );
}
