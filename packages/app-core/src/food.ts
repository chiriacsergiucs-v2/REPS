// Food wording the web and the Expo app share (ADR-041): a failed command (QG-15), amounts, macro and story lines.
import type { CommandError } from '@reps/backend';
import {
  formatAmount,
  formatDayTotals,
  formatEnergy,
  type DayTotals,
  type EnergyUnit,
  type FastError,
  type FoodError,
  type MacroSummaryLine,
  type StoryItem,
  type TargetError,
} from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import { formatCivilDate, LOCALE, pluralText, t, type MessageKey } from '@reps/i18n';
import {
  baseCommandMessage,
  MACRO_LINE_KEY,
  MACRO_NAME_KEY,
  measuredAmount,
  UNIT_KEY,
  withoutText,
} from '@reps/i18n/food-keys';
import { tStory } from '@reps/i18n/w2food';

/** "90 kcal": the unrounded E rounded once for display (BR-006). */
export const energyText = (value: Decimal, unit: EnergyUnit): string => `${formatEnergy(value)} ${t(UNIT_KEY[unit])}`;

const decimalFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 20 });
/** A stored input exactly as entered, in ro-RO notation ("1,5"). */
export const decimalText = (value: Decimal): string => decimalFormat.format(value as Intl.StringNumericLiteral);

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
      return item.name ?? t('food.entry.unnamed');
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
