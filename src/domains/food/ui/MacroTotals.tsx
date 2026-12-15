// Macro totals of the day summary (Task 77, PT-002; F-017 Food journal day view and daily totals; C-FO-32): the
// carbohydrate, protein and fat grams of the day from the owner-only view, rounded once for display in ro-RO
// (BR-006). A macro no entry carries reads "unknown", never 0; a macro some entries lack carries the incomplete
// wording. A day with no entries shows no macro line (AC-F017-05). Energy stays on its own kcal and kJ lines (D-302).
import { useEffect, useState, type ReactElement } from 'react';
import { t, type MessageKey } from '../../../platform/i18n/index.ts';
import type { CivilDate } from '../../../shared/time.ts';
import { formatAmount, macroSummary, type MacroKey, type MacroSummaryLine } from '../model/index.ts';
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

export function MacroTotals(props: FoodContext & { date: CivilDate; reloadKey: number }): ReactElement | null {
  const { data, accountId, date, reloadKey } = props;
  const [lines, setLines] = useState<MacroSummaryLine[]>([]);
  useEffect(() => {
    let live = true;
    void data.getDayMacros({ date, accountId }).then((result) => {
      if (live && result.ok) setLines(macroSummary(result.value));
    });
    return () => {
      live = false;
    };
  }, [data, accountId, date, reloadKey]);
  if (lines.length === 0) return null;
  return (
    <ul className="food__list" aria-label={t('food.day.macros.section')}>
      {lines.map((line) => (
        <li key={line.macro} className="food__entry">
          <span className="food__entry-text">{macroText(line)}</span>
          {line.total !== null && line.entriesWithout > 0 ? (
            <span className="food__meta">
              {t('food.day.macros.incomplete', { without: withoutText(line.entriesWithout) })}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
