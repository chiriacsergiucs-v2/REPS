// The totals sections under the native food day (Task 745; web: MacroTotals, NutrientTotals, TargetProgress). All three are
// owner-only reads that load and fail on their own, so the entry list stays usable when one fails. Amounts only: a nutrient
// no entry carries is not shown and a missing value is never counted as 0 (BR-008); nothing is converted (D-302).
import { RetryBlock } from '../RetryBlock.tsx';
import { plural, formatPercent, t, type MessageKey } from '@reps/i18n';
import { tW2Mobile } from '@reps/i18n/w2mobile';
import {
  foodData,
  formatAmount,
  macroBreakdown,
  macroSummary,
  NUTRIENT_UNIT,
  resolveTarget,
  TARGET_NUTRIENTS,
  type DayMacros,
  type DayNutrients,
  type DayTotals,
  type MacroKey,
  type MacroSummaryLine,
  type NutrientTarget,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, useTheme } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AMOUNT_UNIT_KEY, mlText, NUTRIENT_LABEL } from './shared.ts';

type Props = { date: CivilDate; accountId: AccountId; reloadKey: number };

/** The result stored with the date and account it belongs to; another key reads as nothing (no stale day). A failed
 * read drops the old value and keeps the error, so old totals never stay after a change (QG-15). */
function useDayRead<T>(
  { date, accountId, reloadKey }: Props,
  read: (input: {
    date: CivilDate;
    accountId: AccountId;
  }) => Promise<{ ok: true; value: T } | { ok: false; error: { readonly kind: string } }>,
): { value: T | null; error: { readonly kind: string } | undefined; retry: () => void } {
  const [stored, setStored] = useState<{ key: string; value: T | null; error?: { readonly kind: string } } | null>(
    null,
  );
  const [attempt, setAttempt] = useState(0);
  const key = `${accountId}:${date}`;
  useEffect(() => {
    let live = true;
    void read({ date, accountId }).then((result) => {
      if (!live) return;
      setStored(result.ok ? { key, value: result.value } : { key, value: null, error: result.error });
    });
    return () => {
      live = false;
    };
    // `read` is a module-level function of the data object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, accountId, reloadKey, attempt]);
  const view = stored?.key === key ? stored : null;
  return { value: view?.value ?? null, error: view?.error, retry: () => setAttempt((n) => n + 1) };
}

export function withoutText(count: number): string {
  const n = String(count);
  return plural(count, {
    one: t('food.nutrient.withoutOne'),
    few: t('food.nutrient.withoutMany', { n }),
    other: t('food.nutrient.withoutLarge', { n }),
  });
}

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

/** Macro totals of the day with each macro's share of the macro energy (C-FO-32, C-FO-33). */
export function MacroTotals(props: Props & { totals: DayTotals }) {
  const { value: day, error, retry } = useDayRead<DayMacros>(props, (input) => foodData.getDayMacros(input));
  const theme = useTheme();
  const lines = day ? macroSummary(day) : [];
  if (error) return <RetryBlock error={error} onRetry={retry} />;
  if (!day || lines.length === 0) return null;
  const breakdown = macroBreakdown(day, props.totals);
  const shares = breakdown?.shares.kind === 'shares' ? breakdown.shares.values : [];
  const note: MessageKey | null =
    breakdown === null
      ? null
      : breakdown.shares.kind === 'no_share'
        ? breakdown.shares.reason === 'kj_entries'
          ? 'food.day.breakdown.kj'
          : null
        : breakdown.incomplete
          ? 'food.day.breakdown.partial'
          : null;
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText accessibilityRole="header" color="muted">
        {t('food.day.macros.section')}
      </AppText>
      {lines.map((line) => {
        const share = shares.find((s) => s.macro === line.macro);
        return (
          <View key={line.macro}>
            <AppText>{macroText(line)}</AppText>
            {share ? (
              <AppText variant="caption" color="muted">
                {t('food.day.breakdown.share', { percent: formatPercent(share.percent) })}
              </AppText>
            ) : null}
            {line.total !== null && line.entriesWithout > 0 ? (
              <AppText variant="caption" color="muted">
                {t('food.day.macros.incomplete', { without: withoutText(line.entriesWithout) })}
              </AppText>
            ) : null}
          </View>
        );
      })}
      {note ? (
        <AppText variant="caption" color="muted">
          {t(note)}
        </AppText>
      ) : null}
    </View>
  );
}

/** Nutrient totals of the day (F-094, C-FO-28): the total of entered values and the entries with no value. */
export function NutrientTotals(props: Props) {
  const { value: day, error, retry } = useDayRead<DayNutrients>(props, (input) => foodData.getDayNutrients(input));
  const theme = useTheme();
  const lines = day?.lines.filter((line) => line.entriesWithValue > 0) ?? [];
  if (error) return <RetryBlock error={error} onRetry={retry} />;
  if (lines.length === 0) return null;
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText accessibilityRole="header" color="muted">
        {t('food.nutrient.section')}
      </AppText>
      {lines.map((line) => (
        <View key={line.nutrient}>
          <AppText>
            {t('food.nutrient.total', {
              nutrient: t(NUTRIENT_LABEL[line.nutrient]),
              amount: formatAmount(line.total),
              unit: t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[line.nutrient]]),
            })}
          </AppText>
          {line.entriesWithout > 0 ? (
            <AppText variant="caption" color="muted">
              {withoutText(line.entriesWithout)}
            </AppText>
          ) : null}
        </View>
      ))}
    </View>
  );
}

/** The day's logged nutrients and water against the target that applies to the date (F-095, D-484). Amounts only. */
export function TargetProgress({ date, accountId, reloadKey }: Props) {
  const theme = useTheme();
  const [stored, setStored] = useState<{
    key: string;
    targets: NutrientTarget[];
    nutrients: DayNutrients | null;
    waterMl: number | null;
    /** A failed targets read; a failed nutrients or water read is said on its target's line (QG-15). */
    error: { readonly kind: string } | undefined;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${accountId}:${date}`;
  useEffect(() => {
    let live = true;
    void Promise.all([
      foodData.getNutrientTargets({ accountId }),
      foodData.getDayNutrients({ date, accountId }),
      foodData.getWaterDay({ date, accountId }),
    ]).then(([found, day, water]) => {
      if (!live) return;
      setStored({
        key,
        targets: found.ok ? found.value : [],
        nutrients: day.ok ? day.value : null,
        waterMl: water.ok ? water.value.totalMl : null,
        error: found.ok ? undefined : found.error,
      });
    });
    return () => {
      live = false;
    };
  }, [key, date, accountId, reloadKey, attempt]);
  const view = stored?.key === key ? stored : null;
  const lines = TARGET_NUTRIENTS.flatMap((nutrient) => {
    const target = view ? resolveTarget({ targets: view.targets, nutrient, date }) : null;
    if (!view || !target) return [];
    const values = {
      nutrient: t(NUTRIENT_LABEL[nutrient]),
      target: nutrient === 'water' ? mlText(Number(target.amount)) : formatAmount(target.amount),
      unit: t(AMOUNT_UNIT_KEY[target.unit]),
    };
    if (nutrient === 'water') {
      if (view.waterMl === null) return [tW2Mobile('food.progress.targetUnread', values)];
      return [t('food.progress.target', { ...values, logged: mlText(view.waterMl) })];
    }
    if (view.nutrients === null) return [tW2Mobile('food.progress.targetUnread', values)];
    const line = view.nutrients.lines.find((l) => l.nutrient === nutrient);
    // BR-008: a nutrient no entry carries is unknown, never 0 (water is its own log and has a real zero).
    const entered = (line?.entriesWithValue ?? 0) > 0;
    const logged = formatAmount(line?.total ?? ('0' as never));
    return [t(entered ? 'food.progress.target' : 'food.progress.targetNone', { ...values, logged })];
  });
  if (lines.length === 0 && !view?.error) return null;
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText accessibilityRole="header" color="muted">
        {t('food.targets.title')}
      </AppText>
      {lines.map((line) => (
        <AppText key={line}>{line}</AppText>
      ))}
      {view?.error ? <RetryBlock error={view.error} onRetry={() => setAttempt((n) => n + 1)} /> : null}
    </View>
  );
}
