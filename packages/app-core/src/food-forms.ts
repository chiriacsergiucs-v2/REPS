// The command and field wording of the food forms (water, servings, own foods, routine items, saved meals, repeat), once for
// the web and the Expo app (ADR-041, QG-15).
import type { CommandError } from '@reps/backend';
import {
  REPEAT_MAX_DATES,
  type Basis,
  type EnergyUnit,
  type PersonalFoodBasis,
  type PersonalFoodDraft,
  type PersonalFoodError,
  type RepeatDateProblem,
  type RepeatError,
  type RoutineItem,
  type RoutineItemError,
  type ServingError,
  type WaterError,
  type Weekday,
} from '@reps/domain-food';
import { t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/food-keys';
import { inputText } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { commandMessage } from './food.ts';

export function waterMessage(error: CommandError<WaterError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  switch (error.kind) {
    case 'stale_revision':
      return 'conflict.title';
    case 'invalid':
      return error.field === 'amountMl' ? 'food.water.invalid' : 'error.generic';
    default:
      return 'error.generic';
  }
}

export function servingMessage(error: CommandError<ServingError>): MessageKey {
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

export const PERSONAL_FOOD_BASES: ReadonlyArray<PersonalFoodBasis> = ['per_100_g', 'per_100_ml'];

/** The own-food form as it opens: the basis and the unit are never preselected (D-301, D-302). */
export const EMPTY_PERSONAL_FOOD: PersonalFoodDraft = {
  name: '',
  basis: null,
  energyUnit: null,
  energyValue: '',
  proteinPerBasis: '',
  fatPerBasis: '',
  carbohydratePerBasis: '',
  code: '',
};

export function personalFoodMessage(error: CommandError<PersonalFoodError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  if (error.kind !== 'invalid') return 'error.generic';
  if ('code' in error && error.code === 'in_use') return 'food.personal.inUse';
  return 'code' in error && error.code === 'duplicate' && error.field === 'code'
    ? 'food.personal.code.duplicate'
    : 'food.personal.invalid';
}

/** The values of the routine item editor, as typed. */
export type RoutineForm = {
  itemId?: Uuid;
  revision?: number;
  name: string;
  energy: string;
  unit: EnergyUnit | null;
  basis: Basis | null;
  portion: string;
  days: ReadonlySet<Weekday>;
  active: boolean;
};

export const EMPTY_ROUTINE: RoutineForm = {
  name: '',
  energy: '',
  unit: null,
  basis: null,
  portion: '',
  days: new Set(),
  active: true,
};

export const routineForm = (item: RoutineItem): RoutineForm => ({
  itemId: item.id,
  ...(item.revision === undefined ? {} : { revision: item.revision }),
  name: item.foodName ?? '',
  // Input text, never grouped: the parser reads "." as the decimal mark.
  energy: inputText(item.labelEnergyValue),
  unit: item.energyUnit,
  basis: item.basis,
  portion: inputText(item.portionQuantity),
  days: new Set(item.weekdays),
  active: item.active,
});

export const routineMessage = (error: CommandError<RoutineItemError>): MessageKey =>
  baseCommandMessage(error) ?? (error.kind === 'stale_revision' ? 'conflict.title' : 'error.generic');

export const savedMealMessage = (error: CommandError<{ kind: string }>): MessageKey =>
  baseCommandMessage(error) ?? (error.kind === 'not_found' ? 'food.detail.missing' : 'error.generic');

export const REPEAT_PROBLEM_KEY: Record<RepeatDateProblem, MessageKey> = {
  source_day: 'food.repeat.sameDay',
  duplicate: 'food.repeat.duplicate',
  too_many: 'food.repeat.limit',
};

/** The text of a repeat message; the limit names its number of dates. */
export const repeatText = (key: MessageKey): string =>
  key === 'food.repeat.limit' ? t(key, { max: String(REPEAT_MAX_DATES) }) : t(key);

export function repeatMessage(error: CommandError<RepeatError>): MessageKey {
  if (error.kind === 'invalid' && error.field === 'dates') {
    if (error.code === 'too_many') return 'food.repeat.limit';
    if (error.code === 'duplicate') return 'food.repeat.duplicate';
    return 'food.repeat.none';
  }
  return commandMessage(error as Exclude<CommandError<RepeatError>, { field: 'dates' }>);
}
