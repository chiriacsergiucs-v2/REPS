// What the source states beyond energy and macros (F-005): portion weights to pick, extra values per 100 g, declared
// allergens and ingredients. A value the source lacks is not shown, never zero (BR-008).
import type { ReactElement } from 'react';
import { portionText, type CatalogFacts } from '@reps/domain-food';
import { formatDecimal, t } from '@reps/i18n';
import { canonicalDecimal } from '@reps/shared/decimal';
import { Button } from '../../../ui-kit/index.ts';

const EXTRAS = ['fiber', 'sugar', 'saturatedFat', 'salt'] as const;
const text = (value: number) => formatDecimal(canonicalDecimal(String(value)));
function button(portion: { label: string; grams: number }): string {
  const label = portionText(portion.label);
  const grams = text(portion.grams);
  return label ? t('food.facts.portion', { label, grams }) : t('food.facts.portionGrams', { grams });
}

export function ProductFacts({
  facts,
  onPortion,
}: {
  facts: CatalogFacts;
  onPortion(grams: string): void;
}): ReactElement {
  const extras = EXTRAS.flatMap((key) => {
    const value = facts[key];
    return value === undefined ? [] : [t(`food.facts.${key}`, { value: text(value) })];
  });
  return (
    <div className="food">
      {facts.portions?.length ? (
        <div className="food__row" role="group" aria-label={t('food.facts.portions')}>
          {facts.portions.map((portion) => (
            <Button
              key={portion.label}
              variant="secondary"
              onPress={() => onPortion(String(portion.grams).replace('.', ','))}
            >
              {button(portion)}
            </Button>
          ))}
        </div>
      ) : null}
      {extras.length ? <p className="food__meta">{[t('food.facts.per100'), extras.join(' · ')].join(': ')}</p> : null}
      {facts.allergens?.length ? (
        <p className="food__meta">
          {t('food.facts.allergens', { list: facts.allergens.map((code) => t(`food.allergen.${code}`)).join(', ') })}
        </p>
      ) : null}
      {facts.ingredients ? (
        <p className="food__meta">{t('food.facts.ingredients', { list: facts.ingredients })}</p>
      ) : null}
    </div>
  );
}
