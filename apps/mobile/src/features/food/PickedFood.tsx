// The picked food of Adaugă aliment (ADR-062; web: food/ui/PickedFood.tsx): name, portion energy, stepper and macros.
import { portionMacros, stepPortion } from '@reps/app-core/food-picked';
import type { LabelEntryDraft, PortionMeasure } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { AppText, HeroImage, IconButton, Surface, useTheme } from '@reps/ui-native';
import { View } from 'react-native';
import { MEASURE_KEY } from './shared.ts';

export function PickedFood(props: {
  draft: LabelEntryDraft;
  measure: PortionMeasure | null;
  energy: string | null;
  locked: boolean;
  onPortion: (portionQuantity: string) => void;
}) {
  const { draft, measure, energy, locked, onPortion } = props;
  const theme = useTheme();
  const step = (direction: 1 | -1) => () => onPortion(stepPortion(draft.portionQuantity, draft.basis, direction));
  const row = { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: theme.spacing.space2 } as const;
  return (
    <Surface style={{ alignItems: 'center', gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
      <View style={{ alignSelf: 'stretch' }}>
        <HeroImage art="original-b-food" variant="banner" />
      </View>
      <AppText weight="700">{draft.foodName}</AppText>
      {energy === null ? null : <AppText variant="display">{energy}</AppText>}
      <View style={[row, { alignItems: 'center', gap: theme.spacing.space4 }]}>
        <IconButton icon="minus" label={t('food.portion.less')} disabled={locked} onPress={step(-1)} />
        <AppText>{[draft.portionQuantity || '0', measure ? t(MEASURE_KEY[measure]) : ''].join(' ').trim()}</AppText>
        <IconButton icon="plus" label={t('food.portion.more')} disabled={locked} onPress={step(1)} />
      </View>
      <View style={row}>
        {portionMacros(draft).map((line) => (
          <View
            key={line}
            style={{
              borderWidth: 1,
              borderColor: theme.colors.cardBorder,
              borderRadius: theme.radius.pill,
              paddingHorizontal: theme.spacing.space4,
              paddingVertical: theme.spacing.space1,
            }}
          >
            <AppText variant="caption">{line}</AppText>
          </View>
        ))}
      </View>
    </Surface>
  );
}
