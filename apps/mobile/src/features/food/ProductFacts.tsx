// What the source states beyond energy and macros (F-005), as apps/web/src/domains/food/ui/ProductFacts.tsx.
import type { CatalogFacts } from '@reps/domain-food';
import { formatDecimal, t } from '@reps/i18n';
import { canonicalDecimal } from '@reps/shared/decimal';
import { AppText, Button, useTheme } from '@reps/ui-native';
import { View } from 'react-native';

const EXTRAS = ['fiber', 'sugar', 'saturatedFat', 'salt'] as const;
const text = (value: number) => formatDecimal(canonicalDecimal(String(value)));

export function ProductFacts({ facts, onPortion }: { facts: CatalogFacts; onPortion: (grams: string) => void }) {
  const theme = useTheme();
  const extras = EXTRAS.flatMap((key) => {
    const value = facts[key];
    return value === undefined ? [] : [t(`food.facts.${key}`, { value: text(value) })];
  });
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      {facts.portions?.map((portion) => (
        <Button
          key={portion.label}
          variant="secondary"
          label={t('food.facts.portion', { label: portion.label, grams: text(portion.grams) })}
          onPress={() => onPortion(String(portion.grams).replace('.', ','))}
        />
      ))}
      {extras.length ? (
        <AppText color="muted">{[t('food.facts.per100'), extras.join(' · ')].join(': ')}</AppText>
      ) : null}
      {facts.allergens?.length ? (
        <AppText color="muted">
          {t('food.facts.allergens', { list: facts.allergens.map((code) => t(`food.allergen.${code}`)).join(', ') })}
        </AppText>
      ) : null}
      {facts.ingredients ? (
        <AppText color="muted">{t('food.facts.ingredients', { list: facts.ingredients })}</AppText>
      ) : null}
    </View>
  );
}
