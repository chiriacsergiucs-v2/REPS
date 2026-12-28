// The vitamin and mineral lines of a product (F-005), once for the web and the Expo app (ADR-041).
import { MICRONUTRIENT_KEYS, type CatalogExtras, type MicronutrientKey } from '@reps/domain-food';
import { formatAmount } from '@reps/i18n';
import { tFoodExtras } from '@reps/i18n/food-extras';

/** In the fixed order of the keys; a nutrient the source lacks has no line, never zero (BR-008). */
export function micronutrientLines(
  micronutrients: CatalogExtras['micronutrients'],
): Array<{ key: MicronutrientKey; text: string }> {
  return MICRONUTRIENT_KEYS.flatMap((key) => {
    const value = micronutrients?.[key];
    return value === undefined ? [] : [{ key, text: tFoodExtras(`food.micro.${key}`, { value: formatAmount(value) }) }];
  });
}
