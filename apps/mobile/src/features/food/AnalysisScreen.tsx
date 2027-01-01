// SCR-067 Nutrient analysis (web: food/ui/AnalysisScreen.tsx; F-017, F-094): per nutrient the total of a day or a range
// and the count of entries without a value; a nutrient no entry carries is unknown, never 0. No comparison column.
import { pluralText, t } from '@reps/i18n';
import {
  analyseNutrients,
  foodSeriesReads,
  formatAmount,
  NUTRIENT_UNIT,
  type DayNutrients,
  type NutrientTotal,
} from '@reps/domain-food';
import type { CivilDate } from '@reps/shared/time';
import { AppText, BackControl, Card, Screen, useAnnounce, useTheme } from '@reps/ui-native';
import { View } from 'react-native';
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
      <View>
        <AppText variant="caption" color="focus" weight="700">
          {t('nav.food')}
        </AppText>
        <ScreenHeader title={t('food.analysis.title')} art="analiza-nutrientilor" />
      </View>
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
          <AppText variant="caption" color="muted">
            {rangeText(view.from, view.to)}
          </AppText>
          <NutrientTable rows={view.value} />
        </Card>
      ) : null}
    </Screen>
  );
}

/** The drawn three columns; each row reads as one sentence with its column names. */
function NutrientTable({ rows }: { rows: NutrientTotal[] }) {
  const theme = useTheme();
  const line = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.space2,
    paddingVertical: theme.spacing.space4,
  } as const;
  const name = { flex: 4 } as const;
  const amount = { flex: 3, alignItems: 'flex-end' } as const;
  const missing = { flex: 3, alignItems: 'flex-end' } as const;
  return (
    <View>
      <View style={line} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={name}>
          <AppText variant="caption" weight="600">
            {t('food.analysis.col.nutrient')}
          </AppText>
        </View>
        <View style={amount}>
          <AppText variant="caption" weight="600">
            {t('food.analysis.col.total')}
          </AppText>
        </View>
        <View style={missing}>
          <AppText variant="caption" weight="600">
            {t('food.analysis.col.incomplete')}
          </AppText>
        </View>
      </View>
      {rows.map((n) => {
        const label = t(NUTRIENT_LABEL[n.nutrient]);
        const total =
          n.total === null
            ? t('food.report.unknown')
            : `${formatAmount(n.total)} ${t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[n.nutrient]])}`;
        const without = pluralText(t('food.analysis.entries', { n: String(n.incompleteCount) }), n.incompleteCount);
        return (
          <View
            key={n.nutrient}
            style={[line, { borderTopWidth: 1, borderTopColor: theme.colors.cardBorder }]}
            accessible
            accessibilityLabel={[
              label,
              [t('food.analysis.col.total'), total].join(': '),
              [t('food.analysis.col.incomplete'), without].join(': '),
            ].join(', ')}
          >
            <View style={name}>
              <AppText>{label}</AppText>
            </View>
            <View style={amount}>
              <AppText color={n.total === null ? 'muted' : 'focus'} weight={n.total === null ? '400' : '700'}>
                {total}
              </AppText>
            </View>
            <View style={missing}>
              <AppText variant="caption" color="muted">
                {without}
              </AppText>
            </View>
          </View>
        );
      })}
    </View>
  );
}
