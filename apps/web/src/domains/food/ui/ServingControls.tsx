// Serving controls of the personal foods screen (Task 194, PT-255; PF-113, F-030): the named servings of one personal
// food per 100 g, each with its energy (the same exact result as typing its grams, `servingPortion`), and the form that
// saves one (name and grams). A food per 100 mL has none (mass only, nothing converted). A refused value shows the
// field error of the model's typed key; nothing is clamped (QG-15). The save holds one operation id: a double press
// does nothing and a retry after an unconfirmed answer resends the same id and payload (ADR-010). Out: logging a count
// of one serving, editing and deleting a serving (logging one serving is the screen's `renderLog`). All text
// through t() (QG-07).
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { servingPortion, validateServing, type ServingDraft, type ServingField } from '@reps/domain-food/model';
import type { FoodServings, PersonalFood, Serving, ServingError, ServingInput } from '@reps/domain-food';
import { Button, focusFirstInvalid, NumberField, TextField } from '../../../ui-kit/index.ts';
import { baseCommandMessage, decimalText, energyText } from './shared.ts';
import './food.css';

export interface ServingControlsProps {
  food: PersonalFood;
  /** The food's name, unique in the list: it tells this food's heading and Save apart from the others. */
  name?: string;
  servings: FoodServings;
  /** The owner's servings of this food, oldest first; null until they are read. */
  list: ReadonlyArray<Serving> | null;
  accountId: Parameters<FoodServings['listServings']>[0]['accountId'];
  online: boolean;
  /** Called after a save so the screen reads the list again. */
  onSaved: () => void;
  /** The log control of one serving. */
  renderLog: (serving: Serving) => ReactNode;
}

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

export function ServingControls(props: ServingControlsProps): ReactElement {
  const { food, name: foodName = food.name, servings, list, accountId, online, onSaved, renderLog } = props;
  const [draft, setDraft] = useState<ServingDraft>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<ServingField, MessageKey>>>({});
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const inFlight = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  // A refused submit puts focus on the first field marked invalid.
  useEffect(() => focusFirstInvalid(formRef.current), [errors]);
  const held = useRef<ServingInput | null>(null);
  const heading = `food-serving-title-${food.id}`;
  const title = t('a11y.itemAction', { action: t('food.serving.title'), item: foodName });
  const nameId = `food-serving-name-${food.id}`;
  const gramsId = `food-serving-grams-${food.id}`;

  const send = async (input: ServingInput): Promise<void> => {
    if (inFlight.current) return; // a double press never sends a second command
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const done = await runWithPending(pendingKey(accountId, 'food_save_serving', food.id), input, (operationId) =>
      servings.saveServing(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind === 'unconfirmed') {
        setUnconfirmed(true); // Retry resends the same id and payload
        return setMessage({ tone: 'error', text: t('food.form.unconfirmed') });
      }
      // A retry refused offline sent nothing: the first send is still unanswered, so its input stays held.
      if (done.error.kind !== 'offline' || !unconfirmed) {
        held.current = null;
        setUnconfirmed(false);
      }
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

  const error = (field: ServingField): { error?: string } => {
    const key = errors[field];
    return key ? { error: t(key) } : {};
  };

  if (food.basis !== 'per_100_g')
    return (
      <section aria-labelledby={heading} className="food__servings">
        <h2 id={heading} aria-label={title}>
          {t('food.serving.title')}
        </h2>
        <p className="food__meta">{t('food.serving.basis.mass_only')}</p>
      </section>
    );

  return (
    <section aria-labelledby={heading} className="food__servings">
      <h2 id={heading} aria-label={title}>
        {t('food.serving.title')}
      </h2>
      {list?.length === 0 ? <p className="food__meta">{t('food.serving.empty')}</p> : null}
      {list && list.length > 0 ? (
        <ul className="food__list">
          {list.map((serving) => {
            const portion = servingPortion(food, serving);
            return (
              <li key={serving.id} className="food__entry">
                <span className="food__entry-text">{serving.name}</span>
                <span className="food__meta">
                  {portion.ok
                    ? t('food.serving.rowMeta', {
                        grams: decimalText(serving.grams),
                        energy: energyText(portion.value.energyValue, portion.value.energyUnit),
                      })
                    : t(portion.error.messageKey)}
                </span>
                {portion.ok ? renderLog(serving) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <form
        ref={formRef}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <fieldset disabled={unconfirmed} style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
          <TextField
            id={nameId}
            label={t('food.serving.name')}
            value={draft.name}
            onChange={(name) => {
              setMessage(null);
              setDraft((d) => ({ ...d, name }));
            }}
            {...error('name')}
          />
          <NumberField
            id={gramsId}
            label={t('food.serving.grams')}
            value={draft.grams}
            onChange={(grams) => {
              setMessage(null);
              setDraft((d) => ({ ...d, grams }));
            }}
            {...error('grams')}
          />
        </fieldset>
        <p role="status">{message?.tone === 'ok' ? message.text : ''}</p>
        {message?.tone === 'error' ? (
          <p role="alert" className="field__error">
            {message.text}
          </p>
        ) : null}
        <Button
          variant="secondary"
          type="submit"
          busy={busy}
          accessibleName={t('a11y.itemAction', {
            action: unconfirmed ? t('action.retry') : t('food.serving.save'),
            item: foodName,
          })}
        >
          {unconfirmed ? t('action.retry') : t('food.serving.save')}
        </Button>
      </form>
    </section>
  );
}
