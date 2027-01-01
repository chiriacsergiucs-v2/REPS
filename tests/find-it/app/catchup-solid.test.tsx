// UI audit B4 (#512; test-gaps "UI audit B4"): the screens t5-one-primary.test.tsx does not cover. No screen shows more
// than one solid (primary) button or link.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { newDraft } from '@reps/domain-strength';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { fakeFood } from '../fakes/food.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, ZONE } from '../strength/strength-render.tsx';
import '../modules/strength.ts';
import '../modules/food.ts';
import '../modules/strength.ts';
import '../modules/history.ts';
import '../modules/weekly.ts';
import '../modules/progress.ts';
import '../modules/identity.ts';
import '../modules/coaching.ts';
import '../modules/consent.ts';

afterEach(resetStrength);

const solid = (): string[] =>
  [...screen.queryAllByRole('button'), ...screen.queryAllByRole('link')]
    .filter((element) => element.classList.contains('btn--primary'))
    .map((element) => element.textContent ?? '');

const ready = async () => {
  await screen.findByRole('heading', { level: 1 });
  await waitFor(() => expect(screen.queryAllByRole('progressbar', { name: t('state.loading') })).toHaveLength(0));
  await new Promise((resolve) => setTimeout(resolve, 50));
};

describe.each(WIDTHS)('at most one solid button at %i px', (width) => {
  test.each([
    ['/mancare', ['Adaugă mâncare']],
    ['/mancare/adauga?fila=manual', ['Adaugă în jurnal']],
    ['/mancare/mese', ['Salvează']],
    ['/mancare/cauta', ['Caută']],
    ['/mancare/retete', ['Caută']],
    ['/mancare/plan', []],
    ['/mancare/cumparaturi', []],
    ['/mancare/tendinte', []],
    ['/istoric', []],
    ['/saptamana', []],
    ['/progres', []],
    ['/cont', []],
    ['/conexiuni', ['Invită un client']],
    ['/antrenamente/activitate', ['Adaugă activitate']],
    ['/antrenamente/locuri', []],
  ])('%s', async (route, expected) => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '250' });
    renderApp({ route, width, account: CLIENT, data: { food } });
    await ready();
    expect(screen.queryByRole('heading', { level: 1, name: t('notFound.title') })).toBeNull();
    await waitFor(() => expect(solid()).toEqual(expected));
  });

  test('the running workout', async () => {
    const strength = fakeStrength();
    await strength.saveDraft(
      newDraft({
        sessionId: 'dddddddd-0000-4000-8000-000000000001' as Uuid,
        accountId: CLIENT.id,
        now: '2026-12-08T09:00:00.000Z' as Instant,
        zone: ZONE,
      }),
    );
    renderStrength({ route: '/antrenamente/activ', width, strength });
    await ready();
    expect(solid()).toHaveLength(1);
  });
});
