// Food wording the web and the Expo app share (ADR-041): a failed command (QG-15), amounts, macro and story lines.
import type { CommandError } from '@reps/backend';
import {
  formatAmount,
  formatDayTotals,
  formatEnergy,
  PER_BASIS_FIELDS,
  type Basis,
  type DayTotals,
  type EnergyUnit,
  type FastError,
  type FoodEntry,
  type FoodError,
  type MacroSummaryLine,
  type PortionMeasure,
  type PreparationState,
  type StoryItem,
  type TargetError,
  type TargetNutrient,
  type TargetUnit,
  type Weekday,
} from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import { formatCivilDate, LOCALE, pluralText, t, type MessageKey } from '@reps/i18n';
import { parseCivilDate, type CivilDate, type IanaZone, type Instant } from '@reps/shared/time';
import * as keys from '@reps/i18n/food-keys';
import { baseCommandMessage, MACRO_LINE_KEY, MACRO_NAME_KEY, measuredAmount, withoutText } from '@reps/i18n/food-keys';
import { tStory } from '@reps/i18n/w2food';

export const UNIT_KEY: Record<EnergyUnit, MessageKey> = keys.UNIT_KEY;
export const BASIS_KEY: Record<Basis, MessageKey> = keys.BASIS_KEY;
export const PREP_KEY: Record<PreparationState, MessageKey> = keys.PREP_KEY;
export const MEASURE_KEY: Record<PortionMeasure, MessageKey> = keys.MEASURE_KEY;
export const NUTRIENT_LABEL: Record<TargetNutrient, MessageKey> = keys.NUTRIENT_LABEL;
export const AMOUNT_UNIT_KEY: Record<TargetUnit, MessageKey> = keys.AMOUNT_UNIT_KEY;
export const WEEKDAY_KEY: Record<Weekday, MessageKey> = keys.WEEKDAY_KEY;
/** How an entry was made. */
export const ROUTE_KEY: Record<FoodEntry['route'], MessageKey> = {
  manual: 'food.route.label',
  copy: 'food.route.copy',
  catalog: 'food.route.catalog',
  energy_only: 'food.entry.energyOnly',
};

export const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];
export const BASES: ReadonlyArray<Basis> = ['per_100_g', 'per_100_ml', 'per_serving'];

/** "90 kcal": the unrounded E rounded once for display (BR-006). */
export const energyText = (value: Decimal, unit: EnergyUnit): string => `${formatEnergy(value)} ${t(UNIT_KEY[unit])}`;

const decimalFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 20 });
/** A stored input exactly as entered, in ro-RO notation ("1,5"). */
export const decimalText = (value: Decimal): string => decimalFormat.format(value as Intl.StringNumericLiteral);

const wholeFormat = new Intl.NumberFormat(LOCALE);
/** "3.500": a whole number of millilitres in ro-RO (water totals and targets). */
export const mlText = (ml: number): string => wholeFormat.format(ml);

/** "150 g": the portion in its measure. */
export function portionText(entry: FoodEntry): string | null {
  if (entry.portionQuantity === null || entry.portionMeasure === null) return null;
  return measuredAmount(decimalText(entry.portionQuantity), Number(entry.portionQuantity), entry.portionMeasure);
}

export const entryName = (entry: FoodEntry): string => entry.foodName ?? t('food.entry.unnamed');

/** A server instant as local date and time in the entry's zone, e.g. "8 dec. 2026, 00:15". */
export const instantText = (instant: Instant, zone: IanaZone): string =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: zone, dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(instant),
  );

/** The draft's journal date when it is a calendar date, else `fallback` (the day a form returns to). */
export function dateOr(raw: string, fallback: CivilDate): CivilDate {
  const parsed = parseCivilDate(raw);
  return parsed.ok ? parsed.value : fallback;
}

/** "{n} intrare | {n} intrări | {n} de intrări" (CLDR ro: one, few, other). */
export const entriesText = (count: number): string => pluralText(t('food.entries', { n: String(count) }), count);

/**
 * The energy lines of a day's entries: kcal (or kJ alone) with the entry count, and kJ beside kcal; none without entries.
 * A unit in `shown` (a goal block already writes its figure) is left out, and the count stays.
 */
export function dayTotalLines(totals: DayTotals, shown?: ReadonlySet<EnergyUnit>): string[] {
  const lines = formatDayTotals(totals);
  if (lines.length === 0) return [];
  const entries = entriesText(lines.reduce((n, line) => n + line.entryCount, 0));
  const kcal = lines.find((line) => line.unit === 'kcal');
  const kj = lines.find((line) => line.unit === 'kJ');
  const head =
    kcal && !shown?.has('kcal')
      ? t('food.day.total', { kcal: kcal.displayTotal, entries })
      : !kcal && kj && !shown?.has('kJ')
        ? t('food.day.totalKjOnly', { kj: kj.displayTotal, entries })
        : t('food.day.entriesOnly', { entries });
  return [head, ...(kcal && kj && !shown?.has('kJ') ? [t('food.day.totalKj', { kj: kj.displayTotal })] : [])];
}

/** One macro total of a day; an unknown one reads "necunoscut", never 0 (BR-008). */
export function macroText(line: MacroSummaryLine): string {
  return line.total === null
    ? t('food.day.macros.unknown', { macro: t(MACRO_NAME_KEY[line.macro]) })
    : t(MACRO_LINE_KEY[line.macro], { amount: formatAmount(line.total) });
}

/**
 * The suggestions of the recent tab, newest first. The same food logged again is one row: same name, portion, energy,
 * macros and meal. Rows that differ but would read the same also carry their date.
 */
export function recentRows(entries: ReadonlyArray<FoodEntry>): { entry: FoodEntry; meta: string }[] {
  const kept = new Map<string, { entry: FoodEntry; meta: string; text: string }>();
  for (const entry of entries) {
    const meta = [portionText(entry), energyText(entry.energyValue, entry.energyUnit)].filter(Boolean).join(' · ');
    const text = [entryName(entry), meta].join(' · ');
    const macros = PER_BASIS_FIELDS.map((field) => entry[field]);
    const key = JSON.stringify([text, entry.basis, macros, entry.mealSlotId]);
    if (!kept.has(key)) kept.set(key, { entry, meta, text });
  }
  const rows = [...kept.values()];
  return rows.map(({ entry, meta, text }) => ({
    entry,
    meta:
      rows.filter((row) => row.text === text).length > 1
        ? [meta, formatCivilDate(entry.journalDate, 'short')].join(' · ')
        : meta,
  }));
}

/** A slot name the app itself gave; a name the person typed is not put on a shared picture. */
const isBuiltInSlot = (label: string): boolean =>
  (
    [
      'onboarding.meal.breakfast',
      'onboarding.meal.lunch',
      'onboarding.meal.dinner',
      'onboarding.meal.snack',
      'onboarding.meal.snack1',
      'onboarding.meal.snack2',
      'food.mealSlot.snacks',
    ] as const
  ).some((key) => t(key) === label);

/** The energy drawn at the end of a food line; empty for the other items. */
export function storyFoodEnergy(item: StoryItem): string {
  return item.field === 'food_names' && item.energy ? energyText(item.energy.value, item.energy.unit) : '';
}

/** The text of one story item; a macro total some entries lack says so. */
export function storyLine(item: StoryItem): string {
  switch (item.field) {
    case 'date':
      return formatCivilDate(item.date, 'long');
    case 'energy':
      return tStory('food.story.energy', { energy: energyText(item.energy, item.unit) });
    case 'entry_count':
      return entriesText(item.count);
    case 'food_names':
      return [item.slot && isBuiltInSlot(item.slot) ? item.slot : null, item.name ?? t('food.entry.unnamed')]
        .filter(Boolean)
        .join(' • ');
    case 'portion':
      return tStory('food.story.portion', {
        portion: measuredAmount(decimalText(item.quantity), Number(item.quantity), item.measure),
      });
    default: {
      const { total, entriesWithout } = item.line;
      const text = macroText(item.line);
      return total !== null && entriesWithout > 0
        ? `${text} (${t('food.day.macros.incomplete', { without: withoutText(entriesWithout) })})`
        : text;
    }
  }
}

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
