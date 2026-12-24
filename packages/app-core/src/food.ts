// The wording of a failed food command, once for the web and the Expo app (ADR-041, QG-15).
import type { CommandError } from '@reps/backend';
import type { FastError, FoodError, TargetError } from '@reps/domain-food';
import type { MessageKey } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/food-keys';

/** The message a failed command shows next to its control (screens.md › States; QG-15). */
export function commandMessage(error: CommandError<FoodError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'not_found':
      return 'food.detail.missing';
    case 'stale_revision':
      return 'conflict.title';
    case 'invalid':
      return invalidMessage(error.field, error.code);
    default:
      return 'error.generic';
  }
}

function invalidMessage(field: string, code: string): MessageKey {
  if (field === 'labelEnergyValue') return code === 'required_non_negative' ? 'form.notNegative' : 'form.number';
  if (field === 'energyUnit') return 'food.form.unitRequired';
  if (field === 'basis') return 'food.form.basisRequired';
  if (field === 'portionQuantity')
    return code === 'measure_mismatch' ? 'food.form.needGrams' : 'food.form.portionPositive';
  if (field === 'preparationState') return 'food.form.needPrepared';
  if (field === 'wholePortionConfirmed') return 'food.energy.confirmHint';
  return 'error.generic';
}

export function fastMessage(error: CommandError<FastError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'stale_revision':
      return 'conflict.title';
    case 'already_open':
      return 'food.fasting.alreadyOpen';
    case 'end_before_start':
      return 'food.fasting.endBeforeStart';
    case 'not_open':
      return 'food.fasting.notOpen';
    default:
      return 'error.generic';
  }
}

export function targetMessage(error: CommandError<TargetError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'invalid':
      return 'food.targets.invalid';
    default:
      return 'error.generic';
  }
}

/** A goal's save; `consentKey` differs on a trainer's form, where the consent is the client's. */
export function goalMessage(
  error: CommandError<{ kind: string }>,
  consentKey: MessageKey = 'consent.required',
): MessageKey {
  if (error.kind === 'consent_required') return consentKey;
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'denied':
      return 'error.denied';
    case 'invalid':
      return 'food.goals.invalid';
    default:
      return 'error.generic';
  }
}
