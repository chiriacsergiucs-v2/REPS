// P6-11 (audit batch B026), web: the exercise history draws 50 sets first and more on request, while the records are
// computed from the whole history.
import { screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeStrength } from '../fakes/strength.ts';
import { renderStrength, resetStrength } from './strength-render.tsx';
import '../modules/strength.ts';

afterEach(resetStrength);

test('50 sets, then 50 more on request; the record from the oldest set shows from the start', async () => {
  const strength = fakeStrength();
  const bench = strength.seedExercise('Împins la piept');
  const set = (load: string) => ({ exercise: bench, load, unit: 'kg' as const, reps: 5 });
  // The oldest session holds the heaviest set, far past the first page.
  strength.seedSession({ date: '2026-01-05', sets: [set('200')] });
  strength.seedSession({ date: '2026-12-07', sets: Array.from({ length: 110 }, () => set('50')) });
  const { user } = renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, strength });
  const rows = () =>
    within(
      screen.getByRole('heading', { level: 2, name: t('exerciseHistory.sets') }).nextElementSibling as HTMLElement,
    ).getAllByRole('listitem');
  const records = await screen.findByRole('region', { name: t('exerciseHistory.records') });
  expect(within(records).getByText(/^200 kg/)).toBeTruthy();
  expect(rows()).toHaveLength(50);
  expect(screen.queryByText('200 kg × 5')).toBeNull();
  const more = () => screen.getByRole('button', { name: t('workouts.loadMore') });
  await user.click(more());
  expect(rows()).toHaveLength(100);
  await user.click(more());
  expect(rows()).toHaveLength(111);
  expect(screen.getByText('200 kg × 5')).toBeTruthy();
  expect(screen.queryByRole('button', { name: t('workouts.loadMore') })).toBeNull();
});
