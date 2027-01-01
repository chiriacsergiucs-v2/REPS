// Task 942: a catalog result shows the product's brand, and About names the food and exercise data sources.
import { screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  catalogReads: {
    searchCatalog: async () => ({
      ok: true,
      value: [
        { id: 'p1', name: 'Iaurt', brand: 'Lactate Nord', source: 'curated', energyKcalPer100g: null },
        { id: 'p2', name: 'Chefir', brand: null, source: 'curated', energyKcalPer100g: null },
      ],
    }),
  },
}));

describe.each(WIDTHS)('Task 942 at %i px', (width) => {
  test('a result shows its brand, and one without a brand shows none', async () => {
    const { user } = renderApp({ route: '/mancare/cauta', account: CLIENT, width });
    await user.type(await screen.findByRole('textbox', { name: t('food.catalog.search.label') }), 'iaurt{Enter}');
    const meta = [t('food.catalog.search.noEnergy'), t('food.catalog.source.curated')];
    expect(await screen.findByText(['Lactate Nord', ...meta].join(' · '))).toBeTruthy();
    expect(screen.getByText(meta.join(' · '))).toBeTruthy();
  });

  test('About credits the data sources', async () => {
    renderApp({ route: '/despre', account: CLIENT, width });
    expect(await screen.findByRole('heading', { level: 2, name: t('legal.about.sources') })).toBeTruthy();
    expect(screen.getByText(t('legal.about.sourcesFood'))).toBeTruthy();
    expect(screen.getByText(t('legal.about.sourcesExercises'))).toBeTruthy();
  });
});
