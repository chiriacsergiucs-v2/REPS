// SCR-067 Nutrient analysis (web: food/ui/AnalysisScreen.tsx; F-017, F-094): per nutrient the total of a day or a range
// and the count of entries without a value; a nutrient no entry carries is unknown, never 0. No comparison column.
import { t } from '@reps/i18n';
import {
  analyseNutrients,
  foodSeriesReads,
  formatAmount,
  NUTRIENT_UNIT,
  type DayNutrients,
  type NutrientTotal,
} from '@reps/domain-food';
import type { CivilDate } from '@reps/shared/time';
import { AppText, BackControl, Card, ListRow, Screen, useAnnounce } from '@reps/ui-native';
import { useJournalContext } from '../journal-context.ts';
import { foodRoutes } from '../routes.ts';
import { rangeText, RangeControls, useRangeLoad } from './range.tsx';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL } from './shared.ts';
import { LoadingLine } from '../ui.tsx';
import { ScreenHeader } from './ScreenHeader.tsx';

const loadAnalysis = (from: CivilDate, to: CivilDate) => foodSeriesReads.getNutrientSeries(from, to);

export function AnalysisScreen() {
  const { accountId, today } = useJournalContext();
  if (accountId === null) return null;
  return <Analysis key={accountId} today={today} />;
}

function Analysis({ today }: { today: CivilDate }) {
  const range = useRangeLoad<DayNutrients[], NutrientTotal[]>({
    initialFrom: today,
    initialTo: today,
    load: loadAnalysis,
    compose: (rows, a, b) => {
      const analysed = analyseNutrients(rows, a, b);
      if (!analysed.ok) return { kind: 'invalid' };
      const any = analysed.value.some((n) => n.entriesWithValue > 0 || n.incompleteCount > 0);
      return any ? { kind: 'ready', value: analysed.value } : { kind: 'empty' };
    },
  });
  const { view } = range;
  useAnnounce(view.phase === 'empty' ? t('food.analysis.empty') : null);
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <ScreenHeader title={t('food.analysis.title')} art="analiza-nutrientilor" />
      <Card>
        <RangeControls range={range} today={today} showLabel={t('food.analysis.show')} />
      </Card>
      {view.phase === 'loading' ? <LoadingLine /> : null}
      {view.phase === 'empty' ? (
        <>
          <AppText>{rangeText(view.from, view.to)}</AppText>
          <AppText color="muted">{t('food.analysis.empty')}</AppText>
        </>
      ) : null}
      {view.phase === 'ready' ? (
        <Card>
          <AppText>{rangeText(view.from, view.to)}</AppText>
          {view.value.map((n) => {
            const total =
              n.total === null
                ? t('food.report.unknown')
                : `${formatAmount(n.total)} ${t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[n.nutrient]])}`;
            return (
              <ListRow
                key={n.nutrient}
                title={t(NUTRIENT_LABEL[n.nutrient])}
                subtitle={[
                  [t('food.analysis.col.total'), total].join(': '),
                  [t('food.analysis.col.incomplete'), String(n.incompleteCount)].join(': '),
                ].join(' · ')}
              />
            );
          })}
        </Card>
      ) : null}
    </Screen>
  );
}
