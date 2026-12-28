// F-007 (C-ST-52): the catalog detail shows the facts, the steps and each illustration with its credit.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { mitLicenceText, tExerciseCatalog } from '@reps/i18n/w2strength';
import { err, ok } from '@reps/shared/result';
import { CatalogDetailDialog } from '../../../apps/web/src/domains/strength/ui/catalog-detail.tsx';

const read = vi.fn();
vi.mock('@reps/domain-strength', async (original) => ({
  ...(await original<typeof import('@reps/domain-strength')>()),
  getCatalogExercise: (id: string) => read(id),
}));
afterEach(cleanup);

const exercise = {
  id: 'x',
  name: 'Zzgenuflexiune',
  source: 'movekit',
  equipment: [],
  muscles: [],
  secondaryMuscles: [],
  category: null,
  difficulty: null,
  mechanic: null,
  force: null,
  instructions: ['Pasul unu'],
  instructionsReviewed: false,
  images: [{ licence: 'MIT', attribution: 'Ana', sourceUrl: 'https://example.test/i', base64: 'UklGRg==' }],
};
const open = () => render(<CatalogDetailDialog id={'x' as never} name="Zzgenuflexiune" onClose={() => undefined} />);

describe('catalog detail', () => {
  test('steps are marked unreviewed; the picture carries its credit, licence text and the MoveKit credit', async () => {
    read.mockResolvedValue(ok(exercise));
    open();
    expect(await screen.findByText('Pasul unu')).toBeTruthy();
    expect(screen.getByText(tExerciseCatalog('detail.unreviewed'))).toBeTruthy();
    expect(screen.getByRole('img', { hidden: true }).getAttribute('src')).toBe('data:image/webp;base64,UklGRg==');
    expect(document.querySelector('.strength__licence')?.textContent).toBe(mitLicenceText('Ana'));
    expect(screen.getByText('https://movekit.com')).toBeTruthy();
  });

  test('a failed read offers a retry', async () => {
    read.mockResolvedValue(err({ kind: 'invalid' }));
    open();
    expect(await screen.findByRole('button', { name: /Încearcă/, hidden: true })).toBeTruthy();
  });
});
