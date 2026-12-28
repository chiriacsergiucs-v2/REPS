// The day's vitamins, minerals and EFSA comparison (Task 933), once for the web and the Expo app (ADR-041): one load and
// the lines of the screen.
import {
  foodData,
  foodReferenceReads,
  hasCatalogAmount,
  formatAmount as formatDayAmount,
  micronutrientTotals,
  NUTRIENT_UNIT,
  referenceAnswer,
  REFERENCE_NUTRIENTS,
  REFERENCE_SOURCE,
  type CatalogExtras,
  type DayNutrients,
  type FoodEntry,
  type MicronutrientTotal,
  type ReferenceAnswer,
  type ReferenceCaveat,
  type ReferenceNutrient,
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

/** The public reference data one open section has already read; a failed read is not kept. */
export type ReferenceCache = { rows?: ReferenceRow[]; products: Map<string, CatalogExtras['micronutrients']> };
export const referenceCache = (): ReferenceCache => ({ products: new Map() });

/** All three reads; one failure fails the whole, so no total is drawn from half of them (QG-15). */
export async function readDayReference(
  input: { date: CivilDate; accountId: AccountId; entries: readonly FoodEntry[] },
  cache: ReferenceCache = referenceCache(),
): Promise<Result<DayReference, { readonly kind: string }>> {
  const { date, accountId, entries } = input;
  const wanted = entries.filter(hasCatalogAmount).map((entry) => entry.catalogProductId);
  const missing = [...new Set(wanted)].filter((id) => !cache.products.has(id));
  const [rows, nutrients, products] = await Promise.all([
    cache.rows ? ok(cache.rows) : foodReferenceReads.readReferenceRows(),
    foodData.getDayNutrients({ date, accountId }),
    foodReferenceReads.readMicronutrients(missing),
  ]);
  if (!rows.ok) return rows;
  if (!nutrients.ok) return nutrients;
  if (!products.ok) return products;
  cache.rows = rows.value;
  for (const id of missing) cache.products.set(id, products.value.get(id) ?? {});
  return ok({
    rows: rows.value,
    nutrients: nutrients.value,
    micronutrients: micronutrientTotals(entries, cache.products),
  });
}

const NUTRIENT_NAME = { fibre: 'food.nutrient.fibre', sodium: 'food.nutrient.sodium' } as const satisfies Record<
  (typeof REFERENCE_NUTRIENTS)[number],
  MessageKey
>;

const INTAKE_KEY = {
  population_intake: 'food.drv.population',
  adequate_intake: 'food.drv.adequate',
  safe_intake: 'food.drv.safe',
} as const;
const REASON_KEY = {
  need_age: 'food.drv.needAge',
  need_sex: 'food.drv.needSex',
  several: 'food.drv.several',
  per_energy: 'food.drv.perEnergy',
  none: 'food.drv.noValue',
} as const satisfies Record<Exclude<ReferenceAnswer['kind'], 'value'>, string>;
const CAVEAT_KEY = {
  retinol_equivalent: 'food.drv.noteRetinol',
  folate_equivalent: 'food.drv.noteFolate',
  phylloquinone: 'food.drv.notePhylloquinone',
} as const satisfies Record<ReferenceCaveat, string>;

/** The EFSA value in its own unit, with its caveat, or why there is none. */
function referenceNotes(day: DayReference, nutrient: ReferenceNutrient, profile: ReferenceProfile): string[] {
  // Without an age the screen asks once, not on every line.
  if (profile.age === null) return [];
  const answer = referenceAnswer(day.rows, nutrient, profile);
  if (answer.kind !== 'value') return [tFoodExtras(REASON_KEY[answer.kind])];
  const { caveat } = REFERENCE_SOURCE[nutrient];
  const text = tFoodExtras(INTAKE_KEY[answer.intake], {
    value: formatAmount(answer.value),
    unit: tFoodExtras(`food.drv.unit.${answer.unit}`),
  });
  return [text, ...(caveat ? [tFoodExtras(CAVEAT_KEY[caveat])] : [])];
}

export type ReferenceLine = { key: string; total: string; notes: string[] };

/** Fibre and sodium: the day's total (unknown when no entry states it) and the EFSA value. */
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
    return {
      key: nutrient,
      total,
      notes: [...(without > 0 ? [withoutText(without)] : []), ...referenceNotes(day, nutrient, profile)],
    };
  });
}

/** The vitamins and minerals some entry states, each with the entries that do not and the EFSA value. */
export function microTotalLines(day: DayReference, profile: ReferenceProfile): ReferenceLine[] {
  return day.micronutrients.map((line) => ({
    key: line.key,
    total: tFoodExtras(`food.micro.${line.key}`, { value: formatAmount(Number(line.total)) }),
    notes: [
      ...(line.entriesWithout > 0 ? [withoutText(line.entriesWithout)] : []),
      ...referenceNotes(day, line.key, profile),
    ],
  }));
}

/** Changes whenever the day's entries do, so the totals are read again. */
export const entriesSignature = (entries: readonly FoodEntry[]): string =>
  entries.map((entry) => `${entry.id}:${entry.revision}`).join();
