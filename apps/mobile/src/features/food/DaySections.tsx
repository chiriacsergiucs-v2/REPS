// The totals sections under the native food day (Task 745; web: MacroTotals, NutrientTotals, TargetProgress). All three are
// owner-only reads that load and fail on their own, so the entry list stays usable when one fails. Amounts only: a nutrient
// no entry carries is not shown and a missing value is never counted as 0 (BR-008); nothing is converted (D-302).
import { targetLines } from '@reps/app-core/food-targets';
import { RetryBlock } from '../RetryBlock.tsx';
import { endsAccess } from '../use-foreground.ts';
import { macroText } from '@reps/app-core/food';
import { withoutText } from '@reps/i18n/food-keys';
import { formatDecimal, formatPercent, t, type MessageKey } from '@reps/i18n';
import {
  foodData,
  formatAmount,
  macroBreakdown,
  macroSummary,
  NUTRIENT_UNIT,
  type DayMacros,
  type DayNutrients,
  type DayTotals,
  type FoodGoal,
  type NutrientTarget,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, MacroBar, Surface, useTheme } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL } from './shared.ts';

type Props = {
  date: CivilDate;
  accountId: AccountId;
  reloadKey: number;
  /** The read follows a return to the app, not a change: its passing failure keeps the shown value. */
  keep?: boolean;
};

/** The result stored with the date and account it belongs to; another key reads as nothing (no stale day). A failed
 * read drops the old value and keeps the error, so old totals never stay after a change (QG-15);
 * `keep` is the one exception. */
function useDayRead<T>(
  { date, accountId, reloadKey, keep = false }: Props,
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
      if (result.ok) return setStored({ key, value: result.value });
      const { error } = result;
      const keeps = keep && !endsAccess(error);
      setStored((prev) => (keeps && prev?.key === key && prev.value !== null ? prev : { key, value: null, error }));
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

export { withoutText };

const MACRO_TONE = { protein: 'brand', carbohydrate: 'fresh', fat: 'accent' } as const;

/** Macro totals of the day with each macro's share of the macro energy (C-FO-32, C-FO-33). */
export function MacroTotals(
  props: Props & {
    totals: DayTotals;
    /** The own goal of the day (the journal widget): the macros sit side by side, each against its target. */
    targets?: Pick<FoodGoal, 'proteinG' | 'fatG' | 'carbohydrateG'>;
  },
) {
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
  const { targets } = props;
  const targetOf = (macro: (typeof lines)[number]['macro']) =>
    macro === 'protein' ? targets?.proteinG : macro === 'fat' ? targets?.fatG : targets?.carbohydrateG;
  return (
    <Surface style={{ gap: theme.spacing.space1, padding: theme.spacing.space6 }}>
      <AppText accessibilityRole="header">{t('food.day.macros.section')}</AppText>
      <View style={targets ? { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 } : {}}>
        {lines.map((line) => {
          const target = line.total === null ? null : targetOf(line.macro);
          const share = shares.find((s) => s.macro === line.macro);
          return (
            <View key={line.macro} style={targets ? { flexGrow: 1, flexBasis: 90 } : {}}>
              {target ? (
                <MacroBar
                  label={macroText(line)}
                  valueText={t('food.macro.target', { target: formatDecimal(target) })}
                  fraction={Number(line.total) / Number(target)}
                  tone={MACRO_TONE[line.macro]}
                />
              ) : share ? (
                <MacroBar
                  label={macroText(line)}
                  valueText={t('food.day.breakdown.share', { percent: formatPercent(share.percent) })}
                  fraction={Number(share.percent) / 100}
                  tone={MACRO_TONE[line.macro]}
                />
              ) : (
                <AppText>{macroText(line)}</AppText>
              )}
              {line.total !== null && line.entriesWithout > 0 ? (
                <AppText variant="caption" color="muted">
                  {t('food.day.macros.incomplete', { without: withoutText(line.entriesWithout) })}
                </AppText>
              ) : null}
            </View>
          );
        })}
      </View>
      {note ? (
        <AppText variant="caption" color="muted">
          {t(note)}
        </AppText>
      ) : null}
    </Surface>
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
    <Surface style={{ gap: theme.spacing.space1, padding: theme.spacing.space6 }}>
      <AppText accessibilityRole="header">{t('food.nutrient.section')}</AppText>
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
    </Surface>
  );
}

/** The day's logged nutrients and water against the target that applies to the date (F-095, D-484). Amounts only. */
export function TargetProgress({ date, accountId, reloadKey, keep = false }: Props) {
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
      const failures = [found, day, water].flatMap((read) => (read.ok ? [] : [read.error]));
      const keeps = keep && failures.length > 0 && !failures.some(endsAccess);
      const next = {
        key,
        targets: found.ok ? found.value : [],
        nutrients: day.ok ? day.value : null,
        waterMl: water.ok ? water.value.totalMl : null,
        error: found.ok ? undefined : found.error,
      };
      setStored((prev) => (keeps && prev?.key === key && !prev.error ? prev : next));
    });
    return () => {
      live = false;
    };
  }, [key, date, accountId, reloadKey, keep, attempt]);
  const view = stored?.key === key ? stored : null;
  const lines = view ? targetLines({ ...view, date }) : [];
  if (lines.length === 0 && !view?.error) return null;
  return (
    <Surface style={{ gap: theme.spacing.space1, padding: theme.spacing.space6 }}>
      <AppText accessibilityRole="header">{t('food.targets.title')}</AppText>
      {lines.map((line) => (
        <AppText key={line}>{line}</AppText>
      ))}
      {view?.error ? <RetryBlock error={view.error} onRetry={() => setAttempt((n) => n + 1)} /> : null}
    </Surface>
  );
}
