// Task 257 (F-100, T-201): the Nutri-Score badge of a catalog search result, as text: the grade's letter, "unavailable" for a
// product without a grade (BR-008), and nothing at all with F-100 off.
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { CatalogProduct } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tRunC } from '@reps/i18n/run-c';
import { CatalogSearch } from '../../../apps/web/src/domains/food/ui/CatalogSearch.tsx';

afterEach(() => vi.unstubAllGlobals());

const product = (id: string, name: string, nutriscoreGrade?: CatalogProduct['nutriscoreGrade']) =>
  ({
    id,
    source: 'curated',
    sourceCode: id,
    name,
    gtin: null,
    energyKcalPer100g: '60',
    proteinPer100g: null,
    fatPer100g: null,
    carbohydratePer100g: null,
    fetchedAt: '2026-12-01T00:00:00.000Z',
    ...(nutriscoreGrade === undefined ? {} : { nutriscoreGrade }),
  }) as unknown as CatalogProduct;

async function search() {
  const found = [product('p1', 'Iaurt', 'b'), product('p2', 'Lapte', null), product('p3', 'Unt')];
  render(<CatalogSearch reads={{ searchCatalog: async () => ({ ok: true, value: found }) }} onPick={vi.fn()} />);
  fireEvent.change(screen.getByLabelText(t('food.catalog.search.label')), { target: { value: 'iaurt' } });
  fireEvent.click(screen.getByRole('button', { name: t('food.catalog.search.submit') }));
  await screen.findByRole('button', { name: 'Unt' });
}

const rowOf = (name: string) => screen.getByRole('button', { name }).closest('li')?.textContent ?? '';

describe('Nutri-Score badge', () => {
  test('a graded product shows its letter; one without a grade says unavailable', async () => {
    await search();
    expect(rowOf('Iaurt')).toContain(tRunC('food.nutriscore.grade', { grade: 'B' }));
    expect(rowOf('Lapte')).toContain(tRunC('food.nutriscore.unavailable'));
    expect(rowOf('Unt')).toContain(tRunC('food.nutriscore.unavailable'));
  });

  test('with F-100 off no badge is drawn', async () => {
    vi.stubGlobal('__FEATURE_F_100__', false);
    await search();
    expect(screen.queryByText(/Nutri-Score/)).toBeNull();
  });
});
