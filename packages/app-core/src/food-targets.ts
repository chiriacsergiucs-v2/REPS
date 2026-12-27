// The day's logged amounts against the targets that apply to the date (F-095, D-484), one line each, once for the web and the
// Expo app (ADR-041). Amounts only: no recommendation.
import {
  formatAmount,
  resolveTarget,
  TARGET_NUTRIENTS,
  type DayNutrients,
  type NutrientTarget,
} from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tW2Mobile } from '@reps/i18n/w2mobile';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import { AMOUNT_UNIT_KEY, decimalText, mlText, NUTRIENT_LABEL, WEEKDAY_KEY } from './food.ts';

/** The day a target applies to. */
export const targetDayText = (weekday: NutrientTarget['weekday']): string =>
  weekday === null ? t('food.targets.everyDay') : t(WEEKDAY_KEY[weekday]);

/** `nutrients` or `waterMl` null: that read failed, which its target's line says (QG-15), never 0. */
export function targetLines(input: {
  targets: NutrientTarget[];
  nutrients: DayNutrients | null;
  waterMl: number | null;
  date: CivilDate;
}): string[] {
  const { targets, nutrients, waterMl, date } = input;
  return TARGET_NUTRIENTS.flatMap((nutrient) => {
    const target = resolveTarget({ targets, nutrient, date });
    if (!target) return [];
    const values = {
      nutrient: t(NUTRIENT_LABEL[nutrient]),
      target: decimalText(target.amount),
      unit: t(AMOUNT_UNIT_KEY[target.unit]),
    };
    if (nutrient === 'water') {
      if (waterMl === null) return [tW2Mobile('food.progress.targetUnread', values)];
      return [t('food.progress.target', { ...values, logged: mlText(waterMl) })];
    }
    if (nutrients === null) return [tW2Mobile('food.progress.targetUnread', values)];
    const line = nutrients.lines.find((l) => l.nutrient === nutrient);
    // BR-008: a nutrient no entry carries is unknown, never 0 (water is its own log and has a real zero).
    const entered = (line?.entriesWithValue ?? 0) > 0;
    const logged = formatAmount(line?.total ?? ('0' as Decimal));
    return [t(entered ? 'food.progress.target' : 'food.progress.targetNone', { ...values, logged })];
  });
}
