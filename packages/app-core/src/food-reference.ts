// The day's vitamins, minerals and EFSA comparison (Task 933), once for the web and the Expo app (ADR-041): one load and
// the lines of the screen.
import {
  foodData,
  foodReferenceReads,
  formatAmount as formatDayAmount,
  micronutrientTotals,
  NUTRIENT_UNIT,
  referenceValue,
  REFERENCE_NUTRIENTS,
  type DayNutrients,
  type FoodEntry,
  type MicronutrientTotal,
  type ReferenceProfile,
  type ReferenceRow,
} from '@reps/domain-food';
import { formatAmount, t, type MessageKey } from '@reps/i18n';
import { withoutText } from '@reps/i18n/food-keys';
import { tFoodExtras } from '@reps/i18n/food-extras';
import type { AccountId } from '@reps/shared/ids';
import { ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { AMOUNT_UNIT_KEY } from './food.ts';

export type DayReference = { rows: ReferenceRow[]; nutrients: DayNutrients; micronutrients: MicronutrientTotal[] };

/** All three reads; one failure fails the whole, so no total is drawn from half of them (QG-15). */
export async function readDayReference(input: {
  date: CivilDate;
  accountId: AccountId;
  entries: readonly FoodEntry[];
}): Promise<Result<DayReference, { readonly kind: string }>> {
  const { date, accountId, entries } = input;
  const [rows, nutrients, products] = await Promise.all([
    foodReferenceReads.readReferenceRows(),
    foodData.getDayNutrients({ date, accountId }),
    foodReferenceReads.readMicronutrients(
      entries.flatMap((entry) => (entry.catalogProductId ? [entry.catalogProductId] : [])),
    ),
  ]);
  if (!rows.ok) return rows;
  if (!nutrients.ok) return nutrients;
  if (!products.ok) return products;
  return ok({
    rows: rows.value,
    nutrients: nutrients.value,
    micronutrients: micronutrientTotals(entries, products.value),
  });
}

const NUTRIENT_NAME = { fibre: 'food.nutrient.fibre', sodium: 'food.nutrient.sodium' } as const satisfies Record<
  (typeof REFERENCE_NUTRIENTS)[number],
  MessageKey
>;

export type ReferenceLine = { key: string; total: string; notes: string[] };

/** Fibre and sodium: the day's total (unknown when no entry states it) and the EFSA value in its own unit. */
export function comparisonLines(day: DayReference, profile: ReferenceProfile, entryCount: number): ReferenceLine[] {
  return REFERENCE_NUTRIENTS.map((nutrient) => {
    const line = day.nutrients.lines.find((l) => l.nutrient === nutrient);
    const name = t(NUTRIENT_NAME[nutrient]);
    const known = line && line.entriesWithValue > 0 ? line : null;
    const total = known
      ? t('food.nutrient.total', {
          nutrient: name,
          amount: formatDayAmount(known.total),
          unit: t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[nutrient]]),
        })
      : tFoodExtras('food.drv.unknown', { nutrient: name });
    const without = known ? known.entriesWithout : entryCount;
    const reference = referenceValue(day.rows, nutrient, profile);
    const text = reference
      ? tFoodExtras(reference.kind === 'adequate_intake' ? 'food.drv.adequate' : 'food.drv.safe', {
          value: formatAmount(reference.value),
        })
      : tFoodExtras(
          profile.age === null
            ? 'food.drv.needAge'
            : profile.sex === null && referenceValue(day.rows, nutrient, { ...profile, sex: 'female' })
              ? 'food.drv.needSex'
              : 'food.drv.noValue',
        );
    return { key: nutrient, total, notes: [...(without > 0 ? [withoutText(without)] : []), text] };
  });
}

/** The vitamins and minerals some entry states, each with the entries that do not. */
export function microTotalLines(day: DayReference): ReferenceLine[] {
  return day.micronutrients.map((line) => ({
    key: line.key,
    total: tFoodExtras(`food.micro.${line.key}`, { value: formatAmount(Number(line.total)) }),
    notes: line.entriesWithout > 0 ? [withoutText(line.entriesWithout)] : [],
  }));
}

/** Changes whenever the day's entries do, so the totals are read again. */
export const entriesSignature = (entries: readonly FoodEntry[]): string =>
  entries.map((entry) => `${entry.id}:${entry.revision}`).join();
