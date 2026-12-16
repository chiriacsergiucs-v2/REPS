// SCR-060 progress graph (WP-101; F-097; screens.md; ui-tests.md §3) at 390 and 1280 px with the in-memory strength
// fake: the points in date order, a tap that opens the session and the empty message without a graph (T-308).
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from './strength-render.tsx';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

const graphOf = async (): Promise<HTMLElement> =>
  (await screen.findByRole('heading', { level: 2, name: t('exerciseHistory.progress') })).closest(
    'section',
  ) as HTMLElement;

describe.each(WIDTHS)('SCR-060 progress graph at %i px', (width) => {
  test('UIAC-SCR060-04 AC-F097-01 T-308 three sessions of 80, 85 and 82,5 kg show three points in date order with a table of the same values', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise: bench, load: '80', unit: 'kg', reps: 5 }] });
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: bench, load: '85', unit: 'kg', reps: 3 }] });
    strength.seedSession({ date: '2026-12-14', sets: [{ exercise: bench, load: '82.5', unit: 'kg', reps: 3 }] });
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    const section = await graphOf();
    const points = within(section).getAllByRole('button');
    expect(points.map((p) => p.getAttribute('aria-label'))).toEqual([
      '80 kg · 1 dec.',
      '85 kg · 7 dec.',
      '82,5 kg · 14 dec.',
    ]);
    const rows = within(within(section).getByRole('table')).getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual(['1 dec.80 kg', '7 dec.85 kg', '14 dec.82,5 kg']);
    // The axis is labelled with the unit.
    expect(within(section).getByText(t('exerciseHistory.progressAxis', { unit: 'kg' }))).toBeTruthy();
  });

  test('UIAC-SCR060-04 AC-F097-04 T-308 pressing a point opens that session', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise: bench, load: '80', unit: 'kg', reps: 5 }] });
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: bench, load: '85', unit: 'kg', reps: 3 }] });
    const { user } = renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    const section = await graphOf();
    await user.click(within(section).getByRole('button', { name: '85 kg · 7 dec.' }));
    expect(await screen.findByText('85 kg × 3')).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: t('exerciseHistory.progress') })).toBeNull();
  });

  test('AC-F097-01 T-308 a single session shows a single point', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise: bench, load: '80', unit: 'kg', reps: 5 }] });
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    const section = await graphOf();
    expect(within(section).getAllByRole('button')).toHaveLength(1);
  });

  test('BR-015 T-308 sets in both units are plotted in kilograms and listed as stored', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise: bench, load: '80', unit: 'kg', reps: 5 }] });
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: bench, load: '200', unit: 'lb', reps: 3 }] });
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    const section = await graphOf();
    expect(within(section).getByText(t('exerciseHistory.progressAxis', { unit: 'kg' }))).toBeTruthy();
    expect(within(section).getByRole('button', { name: '200 lb · 7 dec.' })).toBeTruthy();
  });

  test('UIAC-SCR060-05 AC-F097-02 T-308 an exercise with no confirmed set shows the empty message and no graph', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    expect(await screen.findByText(t('exerciseHistory.empty'))).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: t('exerciseHistory.progress') })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  test('an exercise whose only sets have no load shows no graph', async () => {
    const strength = fakeStrength();
    const pull = strength.seedExercise('Tracțiuni');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise: pull, load: '0', unit: 'kg', reps: 8 }] });
    renderStrength({ route: `/antrenamente/exercitiu/${pull.id}`, width, strength });
    await screen.findByText('0 kg × 8');
    expect(screen.queryByRole('heading', { level: 2, name: t('exerciseHistory.progress') })).toBeNull();
  });
});
