// SCR-064 Nutrition report (web: food/ui/NutritionReportScreen.tsx; F-017): a range picker and a preview composed by the
// model `composeNutritionReport` (unknown stays unknown, never 0; kcal and kJ stay apart). The web's print action is not
// built here: it needs a print module the app does not have.
import { formatCivilDate, t } from '@reps/i18n';
import {
  composeNutritionReport,
  foodSeriesReads,
  formatAmount,
  formatEnergy,
  NUTRIENT_UNIT,
  type DayMacros,
  type DayNutrients,
  type DayTotals,
  type MacroKey,
  type NutritionReport,
} from '@reps/domain-food';
import { err, ok } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, Button, Screen, Surface, useTheme, useAnnounce } from '@reps/ui-native';
import { useJournalContext } from '../journal-context.ts';
import { foodRoutes } from '../routes.ts';
import { rangeText, RangeControls, useRangeLoad } from './range.tsx';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL, UNIT_KEY } from './shared.ts';
import { LoadingLine } from '../ui.tsx';

type ReportRows = { totals: DayTotals[]; macros: DayMacros[]; nutrients: DayNutrients[] };

const MACRO_COL = {
  carbohydrate: 'food.report.col.carbohydrate',
  protein: 'food.report.col.protein',
  fat: 'food.report.col.fat',
} as const satisfies Record<MacroKey, string>;
const MACRO_ORDER: ReadonlyArray<MacroKey> = ['carbohydrate', 'protein', 'fat'];

/** The owner's days of the range, the same two series reads as the web. */
async function loadReport(from: CivilDate, to: CivilDate) {
  const [series, nutrients] = await Promise.all([
    foodSeriesReads.getDailySeries(from, to),
    foodSeriesReads.getNutrientSeries(from, to),
  ]);
  if (!series.ok) return err(series.error);
  if (!nutrients.ok) return err(nutrients.error);
  return ok<ReportRows>({
    totals: series.value.map((d) => d.totals),
    macros: series.value.map((d) => d.macros),
    nutrients: nutrients.value,
  });
}

export function NutritionReportScreen() {
  const { accountId, today } = useJournalContext();
  if (accountId === null) return null;
  return <Report key={accountId} today={today} />;
}

function Report({ today }: { today: CivilDate }) {
  const range = useRangeLoad<ReportRows, NutritionReport>({
    initialFrom: addDays(today, -6),
    initialTo: today,
    load: loadReport,
    compose: (rows, a, b) => {
      const composed = composeNutritionReport({ from: a, to: b, ...rows });
      if (!composed.ok) return { kind: 'invalid' };
      return composed.value.kind === 'empty' ? { kind: 'empty' } : { kind: 'ready', value: composed.value };
    },
  });
  const { view } = range;
  useAnnounce(view.phase === 'empty' ? t('food.report.empty') : null);
  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {t('food.report.title')}
      </AppText>
      <AppText>{t('food.report.intro')}</AppText>
      <RangeControls range={range} today={today} showLabel={t('food.report.show')} />
      {view.phase === 'loading' ? <LoadingLine /> : null}
      {view.phase === 'empty' ? (
        <>
          <AppText>{rangeText(view.from, view.to)}</AppText>
          <AppText color="muted">{t('food.report.empty')}</AppText>
        </>
      ) : null}
      {view.phase === 'ready' ? <Preview report={view.value} /> : null}
    </Screen>
  );
}

function Preview({ report }: { report: NutritionReport }) {
  const theme = useTheme();
  const card = { gap: theme.spacing.space1, padding: theme.spacing.space4 };
  return (
    <>
      <AppText>{rangeText(report.from, report.to)}</AppText>
      <AppText accessibilityRole="header">{t('food.report.daysHeading')}</AppText>
      {report.days.map((day) => (
        <Surface key={day.journalDate} style={card}>
          <AppText accessibilityRole="header">{formatCivilDate(day.journalDate, 'short')}</AppText>
          <AppText variant="caption" color="muted">
            {t('food.report.col.energy')}
          </AppText>
          {day.energy.map((line) => (
            <AppText key={line.unit}>
              {t('food.report.energyCell', {
                value: formatEnergy(line.totalUnrounded),
                unit: t(UNIT_KEY[line.unit]),
              })}
            </AppText>
          ))}
          {MACRO_ORDER.map((macro) => {
            const line = day.macros.find((m) => m.macro === macro);
            let text = t('food.report.unknown');
            if (line && line.total !== null) {
              const value = formatAmount(line.total);
              text = line.entriesWithout > 0 ? t('food.report.incomplete', { value }) : value;
            }
            return <AppText key={macro}>{[t(MACRO_COL[macro]), text].join(': ')}</AppText>;
          })}
        </Surface>
      ))}
      {report.nutrients.length > 0 ? (
        <>
          <AppText accessibilityRole="header">{t('food.report.nutrientsHeading')}</AppText>
          {report.nutrients.map((n) => {
            const name = t(NUTRIENT_LABEL[n.nutrient]);
            if (n.total === null)
              return <AppText key={n.nutrient}>{t('food.report.nutrientUnknown', { nutrient: name })}</AppText>;
            const line = t('food.report.nutrientLine', {
              nutrient: name,
              amount: formatAmount(n.total),
              unit: t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[n.nutrient]]),
            });
            return (
              <AppText key={n.nutrient}>
                {n.incompleteCount > 0
                  ? t('food.report.nutrientIncomplete', { line, n: String(n.incompleteCount) })
                  : line}
              </AppText>
            );
          })}
        </>
      ) : null}
      <AppText color="muted">{t('food.report.note')}</AppText>
    </>
  );
}
