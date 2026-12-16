// Macro totals of the day summary (Task 77, PT-002; F-017 Food journal day view and daily totals; C-FO-32): the
// carbohydrate, protein and fat grams of the day from the owner-only view, rounded once for display in ro-RO
// (BR-006). A macro no entry carries reads "unknown", never 0; a macro some entries lack carries the incomplete
// wording. A day with no entries shows no macro line (AC-F017-05). Energy stays on its own kcal and kJ lines (D-302).
// Task 82 (PT-007): given the day's energy totals, each line also shows the macro's share of the macro energy
// (C-FO-33 `macroBreakdown`, D-512 factors 4/9/4 kcal/g) as text, in ro-RO; a day with any kJ entry shows no share and
// says why (D-302), an incomplete day says the shares cover only the entries with values. No bar: the text is the
// breakdown.
import { useEffect, useState, type ReactElement } from 'react';
import { formatPercent, t, type MessageKey } from '../../../platform/i18n/index.ts';
import type { CivilDate } from '../../../shared/time.ts';
import {
  formatAmount,
  macroBreakdown,
  macroSummary,
  type DayMacros,
  type DayTotals,
  type MacroBreakdown,
  type MacroKey,
  type MacroSummaryLine,
} from '../model/index.ts';
import { withoutText } from './NutrientTotals.tsx';
import type { FoodContext } from './shared.ts';

const MACRO_LINE_KEY = {
  carbohydrate: 'food.day.macros.carbohydrate',
  protein: 'food.day.macros.protein',
  fat: 'food.day.macros.fat',
} as const satisfies Record<MacroKey, MessageKey>;
const MACRO_NAME_KEY = {
  carbohydrate: 'nutrient.carbs',
  protein: 'nutrient.protein',
  fat: 'nutrient.fat',
} as const satisfies Record<MacroKey, MessageKey>;

function macroText(line: MacroSummaryLine): string {
  return line.total === null
    ? t('food.day.macros.unknown', { macro: t(MACRO_NAME_KEY[line.macro]) })
    : t(MACRO_LINE_KEY[line.macro], { amount: formatAmount(line.total) });
}

/** The breakdown's note under the lines: why no share is shown, or that the shares cover only entries with values. */
function breakdownNote(breakdown: MacroBreakdown): MessageKey | null {
  if (breakdown.shares.kind === 'no_share')
    return breakdown.shares.reason === 'kj_entries' ? 'food.day.breakdown.kj' : null;
  return breakdown.incomplete ? 'food.day.breakdown.partial' : null;
}

export function MacroTotals(
  props: FoodContext & { date: CivilDate; reloadKey: number; totals?: DayTotals },
): ReactElement | null {
  const { data, accountId, date, reloadKey, totals } = props;
  const [day, setDay] = useState<DayMacros | null>(null);
  useEffect(() => {
    let live = true;
    void data.getDayMacros({ date, accountId }).then((result) => {
      if (live && result.ok) setDay(result.value);
    });
    return () => {
      live = false;
    };
  }, [data, accountId, date, reloadKey]);
  const lines = day ? macroSummary(day) : [];
  if (!day || lines.length === 0) return null;
  const breakdown = totals ? macroBreakdown(day, totals) : null;
  const shares = breakdown?.shares.kind === 'shares' ? breakdown.shares.values : [];
  const note = breakdown ? breakdownNote(breakdown) : null;
  return (
    <>
      <ul className="food__list" aria-label={t('food.day.macros.section')}>
        {lines.map((line) => {
          const share = shares.find((s) => s.macro === line.macro);
          return (
            <li key={line.macro} className="food__entry">
              <span className="food__entry-text">{macroText(line)}</span>
              {share ? (
                <span className="food__meta">
                  {t('food.day.breakdown.share', { percent: formatPercent(share.percent) })}
                </span>
              ) : null}
              {line.total !== null && line.entriesWithout > 0 ? (
                <span className="food__meta">
                  {t('food.day.macros.incomplete', { without: withoutText(line.entriesWithout) })}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      {note ? <p className="food__meta">{t(note)}</p> : null}
    </>
  );
}
