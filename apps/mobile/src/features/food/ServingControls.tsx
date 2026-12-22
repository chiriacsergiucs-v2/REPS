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
import { useRef, useState } from 'react';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { baseCommandMessage, type Note } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { decimalText, energyText } from './shared.ts';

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
  /** The owner's servings of this food, oldest first. */
  list: ReadonlyArray<Serving>;
  accountId: AccountId;
  online: boolean;
  onSaved: () => void;
}) {
  const { food, list, accountId, online, onSaved } = props;
  const [draft, setDraft] = useState<ServingDraft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<ServingField, MessageKey>>>({});
  const [message, setMessage] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const inFlight = useRef(false);
  const held = useRef<ServingInput | null>(null);

  const send = async (input: ServingInput): Promise<void> => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const done = await runWithPending(pendingKey(accountId, 'food_save_serving', food.id), input, (operationId) =>
      foodServings.saveServing(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind === 'unconfirmed') {
        setUnconfirmed(true);
        return setMessage({ tone: 'error', text: t('food.form.unconfirmed') });
      }
      held.current = null;
      setUnconfirmed(false);
      return setMessage({ tone: 'error', text: t(failMessage(done.error)) });
    }
    held.current = null;
    setUnconfirmed(false);
    setDraft(EMPTY);
    setErrors({});
    setMessage({ tone: 'ok', text: t('food.serving.saved') });
    onSaved();
  };

  const submit = (): void => {
    if (unconfirmed && held.current) return void send(held.current);
    const checked = validateServing(draft);
    if (!checked.ok) {
      setErrors(Object.fromEntries(checked.error.map((p) => [p.field, p.messageKey])));
      return setMessage({ tone: 'error', text: t('food.serving.invalid') });
    }
    setErrors({});
    if (!online) return setMessage({ tone: 'error', text: t('error.offlineWrite') });
    held.current = { foodId: food.id, ...checked.value };
    void send(held.current);
  };

  const change = (next: Partial<ServingDraft>): void => {
    setMessage(null);
    setDraft((d) => ({ ...d, ...next }));
  };
  const error = (field: ServingField): { errorText?: string } => {
    const key = errors[field];
    return key ? { errorText: t(key) } : {};
  };

  return (
    <>
      <AppText accessibilityRole="header">{t('food.serving.title')}</AppText>
      {food.basis !== 'per_100_g' ? (
        <AppText variant="caption" color="muted">
          {t('food.serving.basis.mass_only')}
        </AppText>
      ) : (
        <>
          {list.length === 0 ? (
            <AppText variant="caption" color="muted">
              {t('food.serving.empty')}
            </AppText>
          ) : null}
          {list.map((serving) => {
            const portion = servingPortion(food, serving);
            return (
              <ListRow
                key={serving.id}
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
            );
          })}
          <TextField
            label={t('food.serving.name')}
            value={draft.name}
            editable={!unconfirmed}
            onChangeText={(name) => change({ name })}
            {...error('name')}
          />
          <TextField
            label={t('food.serving.grams')}
            value={draft.grams}
            keyboardType="decimal-pad"
            editable={!unconfirmed}
            onChangeText={(grams) => change({ grams })}
            {...error('grams')}
          />
          <NoteLine note={message} />
          <Button label={unconfirmed ? t('action.retry') : t('food.serving.save')} disabled={busy} onPress={submit} />
        </>
      )}
    </>
  );
}
