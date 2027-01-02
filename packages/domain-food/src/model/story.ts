// The story image content (Task 472, PT-1010; PF-077, F-137 Share a day or meal as an image): the values of one food
// day or one food entry that the person chose to show. An excluded field has no item, so nothing downstream can draw
// it. Day energy comes from the lines of the `food_day_totals` view and day macros from `food_day_macro_totals`; nothing
// is summed here. Food only: no other domain's type enters. Text and number formatting belong to the drawing side.
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import { UNIT_ORDER } from './energy.ts';
import type { MealSlot } from './meal-slot.ts';
import { macroSummary, type DayMacros, type MacroSummaryLine } from './totals.ts';
import type { DayTotals, EnergyUnit, FoodEntry, PortionMeasure } from './types.ts';

/** The field names a person can exclude; the tokens stored by `discovery_save_story_settings` (Task 471). */
export const STORY_FIELDS = [
  'date',
  'energy',
  'entry_count',
  'food_names',
  'portion',
  'carbohydrate',
  'protein',
  'fat',
] as const;
export type StoryField = (typeof STORY_FIELDS)[number];

/** Left out until the person saves a choice of their own (owner decision 2026-12-23). */
const DEFAULT_EXCLUDED_FIELDS: ReadonlyArray<StoryField> = ['food_names'];

/** A saved choice wins, also an empty one (everything shown). */
export const storyExclusions = (saved: { excludedFields: ReadonlyArray<string> } | null): ReadonlyArray<string> =>
  saved === null ? DEFAULT_EXCLUDED_FIELDS : saved.excludedFields;

export type StoryItem =
  | { field: 'date'; date: CivilDate }
  | { field: 'energy'; unit: EnergyUnit; energy: Decimal }
  | { field: 'entry_count'; count: number }
  /** `name` null = the entry has no name. `slot` is the entry's meal; `energy` is absent when energy is left out. */
  | { field: 'food_names'; name: string | null; slot?: string; energy?: { unit: EnergyUnit; value: Decimal } }
  | { field: 'portion'; quantity: Decimal; measure: PortionMeasure }
  | { field: 'carbohydrate' | 'protein' | 'fat'; line: MacroSummaryLine };

export type StoryContent = { kind: 'day' | 'meal'; items: StoryItem[] };

/** An excluded token that is not a story field matches nothing. */
const without = (items: StoryItem[], excluded: ReadonlyArray<string>): StoryItem[] =>
  items.filter((item) => !excluded.includes(item.field));

/** The food line of one entry, with its meal and, unless energy is left out, its stored energy. */
const foodItem = (entry: FoodEntry, slots: ReadonlyArray<MealSlot>, excluded: ReadonlyArray<string>): StoryItem => {
  const slot = slots.find((s) => s.id === entry.mealSlotId)?.label;
  return {
    field: 'food_names',
    name: entry.foodName,
    ...(slot === undefined ? {} : { slot }),
    ...(excluded.includes('energy') ? {} : { energy: { unit: entry.energyUnit, value: entry.energyValue } }),
  };
};

/** The day variant, from the food day read and, when it was read, the day's macro view of the same date. */
export function dayStory(
  day: { entries: ReadonlyArray<FoodEntry>; totals: DayTotals },
  macros: DayMacros | null,
  excluded: ReadonlyArray<string>,
  slots: ReadonlyArray<MealSlot> = [],
): StoryContent {
  const date = day.totals.journalDate;
  const lines = day.totals.lines
    .filter((line) => line.entryCount > 0)
    .sort((a, b) => UNIT_ORDER[a.unit] - UNIT_ORDER[b.unit]);
  const count = lines.reduce((sum, line) => sum + line.entryCount, 0);
  const items: StoryItem[] = [
    { field: 'date', date },
    ...lines.map((line): StoryItem => ({ field: 'energy', unit: line.unit, energy: line.totalUnrounded })),
    ...(count > 0 ? [{ field: 'entry_count', count } as const] : []),
    ...day.entries.map((entry) => foodItem(entry, slots, excluded)),
    ...(macros?.journalDate === date
      ? macroSummary(macros).map((line): StoryItem => ({ field: line.macro, line }))
      : []),
  ];
  return { kind: 'day', items: without(items, excluded) };
}

/** The meal variant: one food entry with its stored energy and portion. */
export function mealStory(
  entry: FoodEntry,
  excluded: ReadonlyArray<string>,
  slots: ReadonlyArray<MealSlot> = [],
): StoryContent {
  const items: StoryItem[] = [
    { field: 'date', date: entry.journalDate },
    // The entry's energy has its own line above the names here.
    foodItem(entry, slots, [...excluded, 'energy']),
    { field: 'energy', unit: entry.energyUnit, energy: entry.energyValue },
  ];
  if (entry.portionQuantity !== null && entry.portionMeasure !== null)
    items.push({ field: 'portion', quantity: entry.portionQuantity, measure: entry.portionMeasure });
  return { kind: 'meal', items: without(items, excluded) };
}
