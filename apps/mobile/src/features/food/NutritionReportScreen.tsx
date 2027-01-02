// SCR-064 Nutrition report (web: food/ui/NutritionReportScreen.tsx; F-017): a range picker and a preview composed by the
// model `composeNutritionReport` (unknown stays unknown, never 0; kcal and kJ stay apart). Print hands the same report,
// as HTML, to the system print dialog (report-html.ts, platform/print.ts), where it can also be saved as a PDF.
import { formatCivilDate, t } from '@reps/i18n';
import {
  composeNutritionReport,
  dailyMacroAverages,
  foodSeriesReads,
  formatEnergy,
  type DayMacros,
  type DayNutrients,
  type DayTotals,
  type NutritionReport,
} from '@reps/domain-food';
import { err, ok } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { useState } from 'react';
import { printHtml } from '../../platform/print.ts';
import { averageText, MACRO_COL, MACRO_ORDER, macroText, nutrientText, reportHtml } from './report-html.ts';
import { AppText, BackControl, Button, Card, Chip, Screen, useAnnounce, useTheme } from '@reps/ui-native';
import { View } from 'react-native';
import { dayCountText, periodLines } from '@reps/app-core/food-range';
import { useJournalContext } from '../journal-context.ts';
import { foodRoutes } from '../routes.ts';
import { rangeText, RangeControls, useRangeLoad } from './range.tsx';
import { UNIT_KEY } from './shared.ts';
import { LoadingLine } from '../ui.tsx';

type ReportRows = { totals: DayTotals[]; macros: DayMacros[]; nutrients: DayNutrients[] };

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
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {t('food.report.title')}
      </AppText>
      <AppText>{t('food.report.introApp')}</AppText>
      <Card>
        <RangeControls range={range} today={today} showLabel={t('food.report.show')} />
      </Card>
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
  const averages = dailyMacroAverages(report.days);
  const period = periodLines(report);
  const row = {
    gap: theme.spacing.space1,
    paddingVertical: theme.spacing.space2,
    borderBottomWidth: 1,
    borderColor: theme.colors.cardBorder,
  };
  return (
    <>
      <AppText>{rangeText(report.from, report.to)}</AppText>
      <Card title={t('food.report.daysHeading')} action={<Chip text={dayCountText(report.days.length)} />}>
        {report.days.map((day) => (
          <View key={day.journalDate} style={row}>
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
            {MACRO_ORDER.map((macro) => (
              <AppText key={macro}>{[t(MACRO_COL[macro]), macroText(day, macro)].join(': ')}</AppText>
            ))}
          </View>
        ))}
        <AppText accessibilityRole="header">{t('food.report.average')}</AppText>
        <AppText>
          {MACRO_ORDER.map((macro) => [t(MACRO_COL[macro]), averageText(averages, macro)].join(': ')).join(' · ')}
        </AppText>
      </Card>
      {report.nutrients.length > 0 || period.length > 0 ? (
        <Card title={t('food.report.nutrientsHeading')}>
          {period.map((line) => (
            <View key={line.label} style={row}>
              <AppText>{[line.label, line.value].join(': ')}</AppText>
            </View>
          ))}
          {report.nutrients.map((n) => (
            <View key={n.nutrient} style={row}>
              <AppText>{nutrientText(n)}</AppText>
            </View>
          ))}
        </Card>
      ) : null}
      <AppText color="muted">{t('food.report.note')}</AppText>
      <PrintButton report={report} />
    </>
  );
}

function PrintButton({ report }: { report: NutritionReport }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const print = async () => {
    setBusy(true);
    setFailed(false);
    setFailed(!(await printHtml(reportHtml(report))));
    setBusy(false);
  };
  return (
    <>
      <Button label={t('food.report.print')} disabled={busy} onPress={() => void print()} />
      {failed ? (
        <AppText color="muted" accessibilityRole="alert">
          {t('error.generic')}
        </AppText>
      ) : null}
    </>
  );
}
