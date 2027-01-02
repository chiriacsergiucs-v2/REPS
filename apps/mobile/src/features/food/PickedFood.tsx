// The picked food of Adaugă aliment (ADR-062; web: food/ui/PickedFood.tsx): name, portion energy, stepper and macros.
import { portionMacros, stepPortion } from '@reps/app-core/food-picked';
import type { LabelEntryDraft, PortionMeasure } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { AppText, HeroImage, IconButton, Surface, useTheme } from '@reps/ui-native';
import { View } from 'react-native';
import { MEASURE_KEY } from './shared.ts';

export function PickedFood(props: {
  draft: LabelEntryDraft;
  measure: PortionMeasure | null;
  energy: string | null;
  locked: boolean;
  /** The meal of a new entry, named above the painting. */
  meal?: string | null;
  onPortion: (portionQuantity: string) => void;
}) {
  const { draft, measure, energy, locked, meal, onPortion } = props;
  const theme = useTheme();
  const step = (direction: 1 | -1) => () => onPortion(stepPortion(draft.portionQuantity, draft.basis, direction));
  const between = {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
  } as const;
  return (
    <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
      <HeroImage art="original-b-food" variant="banner" />
      {meal ? (
        <AppText variant="caption" color="focus" weight="700">
          {tFoodMarks('food.add.selectedFor', { meal })}
        </AppText>
      ) : null}
      <View style={[between, { gap: theme.spacing.space2 }]}>
        <AppText weight="700" shrink>
          {draft.foodName}
        </AppText>
        {energy === null ? null : (
          <AppText color="focus" weight="800">
            {energy}
          </AppText>
        )}
      </View>
      <View style={[between, { gap: theme.spacing.space4 }]}>
        <IconButton icon="minus" label={t('food.portion.less')} disabled={locked} onPress={step(-1)} />
        <AppText weight="700">
          {[draft.portionQuantity || '0', measure ? t(MEASURE_KEY[measure]) : ''].join(' ').trim()}
        </AppText>
        <IconButton icon="plus" label={t('food.portion.more')} disabled={locked} onPress={step(1)} />
      </View>
      <View style={{ flexDirection: 'row', gap: theme.spacing.space2 }}>
        {portionMacros(draft).map((line) => (
          <View
            key={line}
            style={{
              flex: 1,
              alignItems: 'center',
              backgroundColor: `${theme.colors.brand}14`,
              borderRadius: theme.radius.md,
              padding: theme.spacing.space2,
            }}
          >
            <AppText variant="caption" align="center">
              {line}
            </AppText>
          </View>
        ))}
      </View>
    </Surface>
  );
}
