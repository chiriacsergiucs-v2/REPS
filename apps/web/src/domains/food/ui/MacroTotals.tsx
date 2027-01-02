// Macro totals of the day summary (Task 77, PT-002; F-017 Food journal day view and daily totals; C-FO-32): the
// carbohydrate, protein and fat grams of the day from the owner-only view, rounded once for display in ro-RO
// (BR-006). A macro no entry carries reads "unknown", never 0; a macro some entries lack carries the incomplete
// wording. A day with no entries shows no macro line (AC-F017-05). Energy stays on its own kcal and kJ lines (D-302).
// Task 82 (PT-007): given the day's energy totals, each line also shows the macro's share of the macro energy
// (C-FO-33 `macroBreakdown`, D-512 factors 4/9/4 kcal/g) as text, in ro-RO; a day with any kJ entry shows no share and
// says why (D-302), an incomplete day says the shares cover only the entries with values. No bar: the text is the
// breakdown.
import { useEffect, useState, type ReactElement } from 'react';
import { formatDecimal, formatPercent, t, type MessageKey } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import {
  macroBreakdown,
  macroSummary,
  type DayMacros,
  type DayTotals,
  type FoodGoal,
  type MacroBreakdown,
} from '@reps/domain-food/model';
import { macroText } from '@reps/app-core/food';
import { withoutText } from '@reps/i18n/food-keys';
import type { FoodContext } from './shared.ts';
import { drawnFraction, readFailureText, ReadError } from '../../../ui-kit/index.ts';
import './food.css';

/** The breakdown's note under the lines: why no share is shown, or that the shares cover only entries with values. */
function breakdownNote(breakdown: MacroBreakdown): MessageKey | null {
  if (breakdown.shares.kind === 'no_share')
    return breakdown.shares.reason === 'kj_entries' ? 'food.day.breakdown.kj' : null;
  return breakdown.incomplete ? 'food.day.breakdown.partial' : null;
}

export function MacroTotals(
  props: FoodContext & {
    date: CivilDate;
    reloadKey: number;
    totals?: DayTotals;
    /** The own goal of the day (the journal widget): each macro with a target draws its bar. */
    targets?: Pick<FoodGoal, 'proteinG' | 'fatG' | 'carbohydrateG'>;
  },
): ReactElement | null {
  const { data, accountId, date, reloadKey, totals, targets } = props;
  const [day, setDay] = useState<DayMacros | null>(null);
  const [error, setError] = useState<{ readonly kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void data.getDayMacros({ date, accountId }).then((result) => {
      if (!live) return;
      // A failed read drops the totals read before it: they are older than the list next to them (QG-15).
      setDay(result.ok ? result.value : null);
      setError(result.ok ? null : result.error);
    });
    return () => {
      live = false;
    };
  }, [data, accountId, date, reloadKey, attempt]);
  if (error) return <ReadError text={readFailureText(error)} onRetry={() => setAttempt((n) => n + 1)} />;
  const lines = day ? macroSummary(day) : [];
  if (!day || lines.length === 0) return null;
  const breakdown = totals ? macroBreakdown(day, totals) : null;
  const shares = breakdown?.shares.kind === 'shares' ? breakdown.shares.values : [];
  const note = breakdown ? breakdownNote(breakdown) : null;
  // The same gap on several macros is said once, under the lines.
  const gaps = lines.filter((line) => line.total !== null && line.entriesWithout > 0);
  const shared =
    gaps.length > 1 && gaps.every((line) => line.entriesWithout === gaps[0]?.entriesWithout) ? gaps[0] : null;
  return (
    <>
      <ul className="food__list food__macros" aria-label={t('food.day.macros.section')}>
        {lines.map((line) => {
          const share = shares.find((s) => s.macro === line.macro);
          const target =
            line.macro === 'protein'
              ? targets?.proteinG
              : line.macro === 'fat'
                ? targets?.fatG
                : targets?.carbohydrateG;
          return (
            <li key={line.macro} className={['food__entry', `food__macro--${line.macro}`].join(' ')}>
              <span className="food__entry-text">{macroText(line)}</span>
              {target ? (
                <>
                  <span className="food__meta">{t('food.macro.target', { target: formatDecimal(target) })}</span>
                  {line.total === null ? null : (
                    <span className="food__macro-track" aria-hidden="true">
                      <span style={{ inlineSize: `${drawnFraction(Number(line.total) / Number(target)) * 100}%` }} />
                    </span>
                  )}
                </>
              ) : null}
              {share ? (
                <span className="food__meta">
                  {t('food.day.breakdown.share', { percent: formatPercent(share.percent) })}
                </span>
              ) : null}
              {!shared && line.total !== null && line.entriesWithout > 0 ? (
                <span className="food__meta">
                  {t('food.day.macros.incomplete', { without: withoutText(line.entriesWithout) })}
                </span>
              ) : null}
            </li>
          );
        })}
      </ul>
      {shared ? (
        <p className="food__meta">{t('food.day.macros.incomplete', { without: withoutText(shared.entriesWithout) })}</p>
      ) : null}
      {note ? <p className="food__meta">{t(note)}</p> : null}
    </>
  );
}
