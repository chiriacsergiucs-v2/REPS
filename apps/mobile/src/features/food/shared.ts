// Text helpers shared by the native food screens: every visible string goes through t() (QG-07, ADR-014), every number
// through the model's formatters (BR-006) or Intl in ro-RO. The web has the same ones from @reps/app-core/food.
import { shortDate, t } from '@reps/i18n';
import type { FoodEntry } from '@reps/domain-food';
import { energyText, portionText } from '@reps/app-core/food';

export {
  AMOUNT_UNIT_KEY,
  BASES,
  BASIS_KEY,
  commandMessage,
  dateOr,
  decimalText,
  energyText,
  entriesText,
  entryName,
  instantText,
  MEASURE_KEY,
  mlText,
  NUTRIENT_LABEL,
  portionText,
  PREP_KEY,
  ROUTE_KEY,
  UNIT_KEY,
  UNITS,
  WEEKDAY_KEY,
} from '@reps/app-core/food';
export { shortDate };

/** The line under an entry's name: `before` (time and meal), the portion, the energy and the energy-only mark. */
export const entrySubtitle = (entry: FoodEntry, before: ReadonlyArray<string | null | undefined> = []): string =>
  [
    ...before,
    portionText(entry),
    energyText(entry.energyValue, entry.energyUnit),
    entry.route === 'energy_only' ? t('food.entry.energyOnly') : null,
  ]
    .filter(Boolean)
    .join(' · ');
