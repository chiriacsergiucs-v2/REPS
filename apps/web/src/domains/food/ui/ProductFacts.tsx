// What the source states beyond energy and macros (F-005): portion weights to pick, extra values per 100 g, declared
// allergens and ingredients. A value the source lacks is not shown, never zero (BR-008). Vitamins, minerals and the photo
// are read only when the person opens their disclosure.
import { useCallback, useId, useRef, useState, type ReactElement } from 'react';
import {
  catalogReads,
  licenceUrl,
  MICRONUTRIENT_KEYS,
  portionText,
  type CatalogFacts,
  type CatalogImage,
  type CatalogReads,
} from '@reps/domain-food';
import { formatAmount, formatDecimal, t } from '@reps/i18n';
import { tFoodExtras } from '@reps/i18n/food-extras';
import { canonicalDecimal } from '@reps/shared/decimal';
import { Button, LoadingState, readFailureText, ReadError, useFocusWhenLost, useLoad } from '../../../ui-kit/index.ts';
import './food.css';

const EXTRAS = ['fiber', 'sugar', 'saturatedFat', 'salt'] as const;
const text = (value: number) => formatDecimal(canonicalDecimal(String(value)));
function button(portion: { label: string; grams: number }): string {
  const label = portionText(portion.label);
  const grams = text(portion.grams);
  return label ? t('food.facts.portion', { label, grams }) : t('food.facts.portionGrams', { grams });
}

type ExtrasReads = Pick<CatalogReads, 'readProductExtras'>;

function Photo({ image, name }: { image: CatalogImage; name: string }): ReactElement {
  const licence = licenceUrl(image.licence);
  const src = `data:image/webp;base64,${image.data}`;
  const separator = ' · ';
  return (
    <figure className="food__photo">
      <img src={src} alt={tFoodExtras('food.extras.photoAlt', { name })} />
      <figcaption className="food__meta">
        {tFoodExtras('food.extras.credit', { author: image.attribution })}
        {separator}
        {licence ? (
          <a className="link" href={licence} target="_blank" rel="noopener noreferrer">
            {image.licence}
          </a>
        ) : (
          image.licence
        )}
        {separator}
        <a className="link" href={image.sourceUrl} target="_blank" rel="noopener noreferrer">
          {tFoodExtras('food.extras.photoSource')}
        </a>
      </figcaption>
    </figure>
  );
}

function ExtrasBody({ productId, name, reads }: { productId: string; name: string; reads: ExtrasReads }): ReactElement {
  const read = useCallback(() => reads.readProductExtras(productId), [reads, productId]);
  // The extras of a product do not change while its form is open: no new read on window focus.
  const [load, reload] = useLoad(read, { refocus: false });
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();
  // After a retry the button is gone: the disclosure's summary takes the focus.
  useFocusWhenLost(load.status, () => box.current?.closest('details')?.querySelector('summary'));
  const content = () => {
    if (load.status === 'loading') return <LoadingState rows={2} />;
    if (load.status === 'error') return <ReadError text={readFailureText(load.error)} onRetry={reload} />;
    const { micronutrients, images } = load.value;
    const amounts = MICRONUTRIENT_KEYS.flatMap((key) => {
      const value = micronutrients?.[key];
      return value === undefined
        ? []
        : [{ key, text: tFoodExtras(`food.micro.${key}`, { value: formatAmount(value) }) }];
    });
    if (amounts.length === 0 && images.length === 0) {
      return <p className="food__meta">{tFoodExtras('food.extras.none')}</p>;
    }
    return (
      <>
        {images.map((image) => (
          <Photo key={image.sourceUrl} image={image} name={name} />
        ))}
        {amounts.length ? (
          <>
            <p id={listId} className="food__meta">
              {tFoodExtras('food.extras.micronutrients')}
            </p>
            <ul aria-labelledby={listId}>
              {amounts.map((amount) => (
                <li key={amount.key}>{amount.text}</li>
              ))}
            </ul>
          </>
        ) : null}
      </>
    );
  };
  return (
    <div ref={box} className="food">
      {content()}
    </div>
  );
}

export function ProductFacts({
  productId,
  name,
  facts,
  onPortion,
  reads = catalogReads,
}: {
  productId: string;
  name: string;
  facts?: CatalogFacts | null | undefined;
  onPortion(grams: string): void;
  reads?: ExtrasReads;
}): ReactElement {
  // Read on the first opening, then kept: closing and opening again asks nothing.
  const [opened, setOpened] = useState(false);
  const extras = EXTRAS.flatMap((key) => {
    const value = facts?.[key];
    return value === undefined ? [] : [t(`food.facts.${key}`, { value: text(value) })];
  });
  return (
    <div className="food">
      {facts?.portions?.length ? (
        <div className="food__row" role="group" aria-label={t('food.facts.portions')}>
          {facts?.portions.map((portion) => (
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
      {facts?.allergens?.length ? (
        <p className="food__meta">
          {t('food.facts.allergens', { list: facts.allergens.map((code) => t(`food.allergen.${code}`)).join(', ') })}
        </p>
      ) : null}
      {facts?.ingredients ? (
        <p className="food__meta">{t('food.facts.ingredients', { list: facts.ingredients })}</p>
      ) : null}
      <details onToggle={(event) => event.currentTarget.open && setOpened(true)}>
        <summary>{tFoodExtras('food.extras.title')}</summary>
        {opened ? <ExtrasBody productId={productId} name={name} reads={reads} /> : null}
      </details>
    </div>
  );
}
