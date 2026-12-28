// F-005: a product's vitamins, minerals and photos are read when the disclosure is first opened, with the credit.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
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
