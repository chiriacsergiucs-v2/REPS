// F-005: a product's vitamins, minerals and photos are read when the disclosure is first opened, with the credit.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tFoodExtras } from '@reps/i18n/food-extras';
import { ok } from '@reps/shared/result';
import { ProductFacts } from '../../../apps/web/src/domains/food/ui/ProductFacts.tsx';

afterEach(cleanup);

const image = { licence: 'CC BY 4.0', attribution: 'Ana', sourceUrl: 'https://example.test/a', data: 'UklGRg==' };

describe('product extras', () => {
  test('nothing is read until opened; then the photo shows with its author and licence', async () => {
    const readProductExtras = vi.fn(async () => ok({ micronutrients: null, images: [image] }));
    render(<ProductFacts productId="p1" name="Iaurt" onPortion={() => undefined} reads={{ readProductExtras }} />);
    expect(readProductExtras).not.toHaveBeenCalled();
    await userEvent.click(screen.getByText(tFoodExtras('food.extras.title')));
    const photo = await screen.findByRole('img', { name: tFoodExtras('food.extras.photoAlt', { name: 'Iaurt' }) });
    expect(photo.getAttribute('src')).toBe('data:image/webp;base64,UklGRg==');
    expect(screen.getByRole('link', { name: 'CC BY 4.0' }).getAttribute('href')).toContain('licenses/by/4.0');
    expect(readProductExtras).toHaveBeenCalledTimes(1);
  });

  test('a source with neither says so', async () => {
    const readProductExtras = vi.fn(async () => ok({ micronutrients: null, images: [] }));
    render(<ProductFacts productId="p1" name="Iaurt" onPortion={() => undefined} reads={{ readProductExtras }} />);
    await userEvent.click(screen.getByText(tFoodExtras('food.extras.title')));
    expect(await screen.findByText(tFoodExtras('food.extras.none'))).toBeTruthy();
  });
});

describe('product facts (Task 980)', () => {
  test('the facts lines show and a portion button gives its grams with a comma', async () => {
    const onPortion = vi.fn();
    render(
      <ProductFacts
        productId="p1"
        name="Iaurt"
        onPortion={onPortion}
        facts={{
          fiber: 2.5,
          allergens: ['milk'],
          ingredients: 'lapte',
          portions: [{ label: '1 serving', grams: 12.5 }],
        }}
      />,
    );
    expect(screen.getByText(new RegExp(t('food.facts.fiber', { value: '2,5' })))).toBeTruthy();
    expect(screen.getByText(t('food.facts.ingredients', { list: 'lapte' }))).toBeTruthy();
    expect(screen.getByText(t('food.facts.allergens', { list: t('food.allergen.milk') }))).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /porție/ }));
    expect(onPortion).toHaveBeenCalledWith('12,5');
  });
});
