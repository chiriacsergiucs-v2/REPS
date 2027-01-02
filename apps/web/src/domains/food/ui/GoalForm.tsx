// The goal form shared by SCR-056 (the client's own goal) and SCR-045 (a trainer's goal for the client): energy above
// zero in kcal or kJ, optional protein, carbohydrate and fat in grams, a start date (F-093; D-482, D-485). Nothing is
// suggested or computed; the amounts are the person's own. Only the unit starts on kcal (UI audit 2027-01-01).
import { useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import type { CommandError } from '@reps/backend';
import type { CivilDate } from '@reps/shared/time';
import { compareDecimals, parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import {
  Button,
  ChoiceGroup,
  NumberField,
  TextField,
  useDiscardGuard,
  useFocusRefusal,
} from '../../../ui-kit/index.ts';
import { validateGoalInput, type GoalDraft, type GoalError, type GoalInput } from '@reps/domain-food/model';
import { UNIT_KEY, UNITS } from './shared.ts';
import './food.css';
import { goalMessage } from '@reps/app-core/food';
export { goalMessage };

type FormField = 'energy' | 'unit' | 'proteinG' | 'fatG' | 'carbohydrateG' | 'effectiveFrom';

export interface GoalFormProps {
  defaultFrom: CivilDate;
  submitLabel: string;
  savedText: string;
  online: boolean;
  /** Sends the goal; the answer is the failed command's error, or null when it was saved. */
  onSave(input: GoalInput): Promise<CommandError<GoalError> | null>;
  /** The message for `consent_required`: the account's own (default) or, on a trainer's form, the client's. */
  consentKey?: MessageKey;
}

export function GoalForm({
  defaultFrom,
  submitLabel,
  savedText,
  online,
  onSave,
  consentKey,
}: GoalFormProps): ReactElement {
  const [draft, setDraft] = useState<GoalDraft>({
    energy: '',
    unit: 'kcal',
    proteinG: '',
    fatG: '',
    carbohydrateG: '',
    effectiveFrom: defaultFrom,
  });
  // What is already stored (or the empty form): anything else is input a leave would lose.
  const [baseline, setBaseline] = useState(draft);
  const discard = useDiscardGuard(
    (Object.keys(draft) as Array<keyof GoalDraft>).some((key) => draft[key] !== baseline[key]),
  );
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [errors, setErrors] = useState<Partial<Record<FormField, MessageKey>>>({});
  const [formBox, refused] = useFocusRefusal<HTMLFormElement>();
  const errorOf = (field: FormField): { error?: string } => {
    const key = errors[field];
    return key ? { error: t(key) } : {};
  };
  const update = (next: Partial<GoalDraft>) => {
    setSaved(false);
    setMessage(null);
    setErrors({});
    setDraft((d) => ({ ...d, ...next }));
  };
  const submit = async () => {
    if (inFlight.current) return; // a double tap never sends a second command (Task 774)
    setSaved(false);
    if (!online) {
      setMessage(t('error.offlineWrite'));
      return;
    }
    const checked = validateGoalInput(draft);
    if (!checked.ok) {
      const found: Partial<Record<FormField, MessageKey>> = {};
      for (const { field } of checked.error) {
        if (field === 'proteinG' || field === 'fatG' || field === 'carbohydrateG')
          found[field] = 'food.nutrient.invalid';
        if (field === 'effectiveFrom') found.effectiveFrom = 'food.dateNeeded';
        if (field === 'energy') {
          // The model reports a missing unit on the energy: each control says its own part.
          const energy = parseDecimalRo(draft.energy);
          if (!energy.ok || compareDecimals(energy.value, '0' as Decimal) <= 0) found.energy = 'food.targets.invalid';
          if (draft.unit === null) found.unit = 'food.form.unitRequired';
        }
      }
      setErrors(found);
      setMessage(null);
      refused();
      return;
    }
    inFlight.current = true;
    setBusy(true);
    const failed = await onSave(checked.value);
    inFlight.current = false;
    setBusy(false);
    if (failed) setMessage(t(goalMessage(failed, consentKey)));
    else {
      setMessage(null);
      setSaved(true);
      setBaseline(draft);
    }
  };
  return (
    <form
      ref={formBox}
      className="food"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="b6-grid2">
        <NumberField
          id="goal-energy"
          label={t('food.goals.energy')}
          value={draft.energy}
          onChange={(energy) => update({ energy })}
          {...errorOf('energy')}
        />
        <ChoiceGroup
          legend={t('food.form.unit')}
          value={draft.unit}
          options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
          onChange={(unit) => update({ unit })}
          {...errorOf('unit')}
        />
      </div>
      <div className="b6-grid3">
        <NumberField
          id="goal-protein"
          label={t('food.goals.protein')}
          value={draft.proteinG}
          onChange={(proteinG) => update({ proteinG })}
          {...errorOf('proteinG')}
        />
        <NumberField
          id="goal-carbs"
          label={t('food.goals.carbs')}
          value={draft.carbohydrateG}
          onChange={(carbohydrateG) => update({ carbohydrateG })}
          {...errorOf('carbohydrateG')}
        />
        <NumberField
          id="goal-fat"
          label={t('food.goals.fat')}
          value={draft.fatG}
          onChange={(fatG) => update({ fatG })}
          {...errorOf('fatG')}
        />
      </div>
      <TextField
        label={t('food.goals.from')}
        type="date"
        value={draft.effectiveFrom}
        onChange={(effectiveFrom) => update({ effectiveFrom })}
        {...errorOf('effectiveFrom')}
      />
      {message ? (
        <p role="alert" className="field__error">
          {message}
        </p>
      ) : null}
      <p role="status">{saved ? savedText : null}</p>
      <Button variant="primary" type="submit" busy={busy}>
        {submitLabel}
      </Button>
      {discard}
    </form>
  );
}
