// What the source states beyond energy and macros (F-005), as apps/web/src/domains/food/ui/ProductFacts.tsx.
// Vitamins, minerals and the photo are read only when the person opens their disclosure.
import {
  catalogReads,
  licenceUrl,
  MICRONUTRIENT_KEYS,
  portionText,
  type CatalogFacts,
  type CatalogImage,
} from '@reps/domain-food';
import { formatAmount, formatDecimal, t } from '@reps/i18n';
import { tExerciseCatalog } from '@reps/i18n/w2strength';
import { tFoodExtras } from '@reps/i18n/food-extras';
import { canonicalDecimal } from '@reps/shared/decimal';
import { AppText, Button, StatusBanner, TextButton, useTheme } from '@reps/ui-native';
import { useCallback, useState } from 'react';
import { Image, Linking, View } from 'react-native';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';

const EXTRAS = ['fiber', 'sugar', 'saturatedFat', 'salt'] as const;
const text = (value: number) => formatDecimal(canonicalDecimal(String(value)));
function button(portion: { label: string; grams: number }): string {
  const label = portionText(portion.label);
  const grams = text(portion.grams);
  return label ? t('food.facts.portion', { label, grams }) : t('food.facts.portionGrams', { grams });
}

function Photo({ image, name }: { image: CatalogImage; name: string }) {
  const theme = useTheme();
  const licence = licenceUrl(image.licence);
  const [failed, setFailed] = useState(false);
  const open = (url: string) => {
    setFailed(false);
    Linking.openURL(url).catch(() => setFailed(true));
  };
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <Image
        accessible
        accessibilityLabel={tFoodExtras('food.extras.photoAlt', { name })}
        source={{ uri: `data:image/webp;base64,${image.data}` }}
        resizeMode="contain"
        style={{ width: '100%', height: 200 }}
      />
      <AppText variant="caption" color="muted">
        {[tFoodExtras('food.extras.credit', { author: image.attribution }), image.licence].join(' · ')}
      </AppText>
      {licence ? (
        <Button
          variant="secondary"
          label={tFoodExtras('food.extras.licenceText', { licence: image.licence })}
          onPress={() => open(licence)}
        />
      ) : null}
      <Button
        variant="secondary"
        label={tFoodExtras('food.extras.photoSource')}
        onPress={() => open(image.sourceUrl)}
      />
      {failed ? <StatusBanner tone="error" message={tExerciseCatalog('detail.imageSourceFailed')} /> : null}
    </View>
  );
}

function ExtrasBody({ productId, name }: { productId: string; name: string }) {
  const read = useCallback(() => catalogReads.readProductExtras(productId), [productId]);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingLine />;
  if (load.status === 'error') return <RetryBlock error={load.error} onRetry={reload} />;
  const { micronutrients, images } = load.value;
  const amounts = MICRONUTRIENT_KEYS.flatMap((key) => {
    const value = micronutrients?.[key];
    return value === undefined ? [] : [{ key, text: tFoodExtras(`food.micro.${key}`, { value: formatAmount(value) }) }];
  });
  if (amounts.length === 0 && images.length === 0)
    return <AppText color="muted">{tFoodExtras('food.extras.none')}</AppText>;
  return (
    <>
      {images.map((image) => (
        <Photo key={image.sourceUrl} image={image} name={name} />
      ))}
      {amounts.length ? <AppText color="muted">{tFoodExtras('food.extras.micronutrients')}</AppText> : null}
      {amounts.map((amount) => (
        <AppText key={amount.key}>{amount.text}</AppText>
      ))}
    </>
  );
}

export function ProductFacts({
  productId,
  name,
  facts,
  onPortion,
}: {
  productId: string;
  name: string;
  facts?: CatalogFacts | null | undefined;
  onPortion: (grams: string) => void;
}) {
  const theme = useTheme();
  const [expanded, setExpanded] = useState(false);
  const extras = EXTRAS.flatMap((key) => {
    const value = facts?.[key];
    return value === undefined ? [] : [t(`food.facts.${key}`, { value: text(value) })];
  });
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      {facts?.portions?.map((portion) => (
        <Button
          key={portion.label}
          variant="secondary"
          label={button(portion)}
          onPress={() => onPortion(String(portion.grams).replace('.', ','))}
        />
      ))}
      {extras.length ? (
        <AppText color="muted">{[t('food.facts.per100'), extras.join(' · ')].join(': ')}</AppText>
      ) : null}
      {facts?.allergens?.length ? (
        <AppText color="muted">
          {t('food.facts.allergens', { list: facts.allergens.map((code) => t(`food.allergen.${code}`)).join(', ') })}
        </AppText>
      ) : null}
      {facts?.ingredients ? (
        <AppText color="muted">{t('food.facts.ingredients', { list: facts.ingredients })}</AppText>
      ) : null}
      <TextButton
        label={tFoodExtras(expanded ? 'food.extras.hide' : 'food.extras.title')}
        expanded={expanded}
        onPress={() => setExpanded(!expanded)}
      />
      {expanded ? <ExtrasBody productId={productId} name={name} /> : null}
    </View>
  );
}
