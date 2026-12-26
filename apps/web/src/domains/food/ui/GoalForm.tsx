// The goal form shared by SCR-056 (the client's own goal) and SCR-045 (a trainer's goal for the client): energy above
// zero in kcal or kJ, optional protein, carbohydrate and fat in grams, a start date (F-093; D-482, D-485). Nothing is
// suggested, computed or prefilled; the amounts are the person's own.
import { useRef, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import type { CommandError } from '@reps/backend';
import type { CivilDate } from '@reps/shared/time';
import { Button, ChoiceGroup, NumberField, TextField, useDiscardGuard } from '../../../ui-kit/index.ts';
import {
  validateGoalInput,
  type EnergyUnit,
  type GoalDraft,
  type GoalError,
  type GoalInput,
} from '@reps/domain-food/model';
import { UNIT_KEY } from './shared.ts';
import './food.css';
import { goalMessage } from '@reps/app-core/food';
export { goalMessage };

const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];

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
    unit: null,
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
  const update = (next: Partial<GoalDraft>) => {
    setSaved(false);
    setMessage(null);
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
      setMessage(t('food.goals.invalid'));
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
      className="food"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="food__row">
        <NumberField
          id="goal-energy"
          label={t('food.goals.energy')}
          value={draft.energy}
          onChange={(energy) => update({ energy })}
        />
        <ChoiceGroup
          legend={t('food.form.unit')}
          value={draft.unit}
          options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
          onChange={(unit) => update({ unit })}
        />
      </div>
      <NumberField
        id="goal-protein"
        label={t('food.goals.protein')}
        value={draft.proteinG}
        onChange={(proteinG) => update({ proteinG })}
      />
      <NumberField
        id="goal-carbs"
        label={t('food.goals.carbs')}
        value={draft.carbohydrateG}
        onChange={(carbohydrateG) => update({ carbohydrateG })}
      />
      <NumberField id="goal-fat" label={t('food.goals.fat')} value={draft.fatG} onChange={(fatG) => update({ fatG })} />
      <TextField
        label={t('food.goals.from')}
        type="date"
        value={draft.effectiveFrom}
        onChange={(effectiveFrom) => update({ effectiveFrom })}
      />
      {message ? (
        <p role="alert" className="field__error">
          {message}
        </p>
      ) : null}
      {saved ? <p role="status">{savedText}</p> : null}
      <Button variant="primary" type="submit" busy={busy}>
        {submitLabel}
      </Button>
      {discard}
    </form>
  );
}
