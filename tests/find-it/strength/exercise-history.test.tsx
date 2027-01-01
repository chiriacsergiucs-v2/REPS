// SCR-060 Exercise history (WP-099; F-055; screens.md; ui-tests.md §3) at 390 and 1280 px with the in-memory strength
// fake: the estimate is labelled with the model and its version beside the unchanged raw set (T-301, AC-F055-01), a set
// without an estimate shows none and never a zero (AC-F055-02), and the estimate follows an edited set (AC-F055-03).
// Records and the graph (F-096, F-097) are tested with WP-100 and WP-101.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeStrength } from '../fakes/strength.ts';
import { expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

const LABEL = t('exerciseHistory.estimate', { model: 'Epley', version: 'v1' });

describe.each(WIDTHS)('SCR-060 at %i px', (width) => {
  test('UIAC-SCR060-01 T-301 a set of 100 kg × 5 shows "Estimare modelată (Epley v1)" and 116,67 kg beside the unchanged set', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: bench, load: '100', unit: 'kg', reps: 5 }] });
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    expect(await screen.findByRole('heading', { level: 1, name: 'Împins la piept' })).toBeTruthy();
    expectHeadingOutline();
    const item = (await screen.findByText('100 kg × 5')).closest('li') as HTMLElement;
    expect(within(item).getByText(t('exerciseHistory.estimateShort'))).toBeTruthy();
    // The model and its version are named once, below the sets of the same card.
    expect(within(item.closest('.card') as HTMLElement).getByText(LABEL)).toBeTruthy();
    expect(within(item).getByText('116,67 kg')).toBeTruthy();
    // The raw set is stored unchanged: the estimate is computed on read and never written (D-497).
    expect(strength.sessions.size).toBe(1);
    expect([...strength.sessions.values()][0]?.sets[0]).toMatchObject({ loadValue: '100', reps: 5 });
  });

  test('AC-F055-02 a set with no load, a load of 0, 0 reps, 13 reps or excluded from comparison shows no estimate and no zero; 12 reps shows one', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: bench, load: '0', unit: 'kg', reps: 5 },
        { exercise: bench, load: '100', unit: 'kg', reps: 0 },
        { exercise: bench, load: '100', unit: 'kg', reps: 13 },
        { exercise: bench, load: '80', unit: 'kg', reps: 6 },
        { exercise: bench, load: '100', unit: 'kg', reps: 12 },
      ],
    });
    const stored = strength.sessions.get(session.id);
    const excluded = stored?.sets[3];
    if (excluded) excluded.excludedFromComparison = true;
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    await screen.findByText('100 kg × 12');
    // Only the 12-rep set carries an estimate: 100 × (1 + 12 / 30) = 140 kg.
    // The records section repeats the label for the best estimate; the sets list marks the 12-rep set alone and names
    // the model once below it.
    const list = screen.getByRole('heading', { level: 2, name: t('exerciseHistory.sets') })
      .nextElementSibling as HTMLElement;
    expect(within(list).getAllByText(t('exerciseHistory.estimateShort'))).toHaveLength(1);
    expect(within(list.closest('.card') as HTMLElement).getAllByText(LABEL)).toHaveLength(1);
    const item = screen.getByText('100 kg × 12').closest('li') as HTMLElement;
    expect(within(item).getByText('140 kg')).toBeTruthy();
    for (const raw of ['0 kg × 5', '100 kg × 0', '100 kg × 13', '80 kg × 6'])
      expect(within(screen.getByText(raw).closest('li') as HTMLElement).queryByText(LABEL)).toBeNull();
    expect(screen.queryByText(/^0 kg$/)).toBeNull();
  });

  test('AC-F055-03 T-301 after the set is edited from 100 kg × 5 to 100 kg × 8 the history shows 126,67 kg beside the new raw set', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [{ exercise: bench, load: '100', unit: 'kg', reps: 5 }],
    });
    const { user } = renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
    await screen.findByText('100 kg × 5');
    await user.click(screen.getByRole('button', { name: rowName('active.editSet') }));
    const dialog = await screen.findByRole('dialog', { name: t('active.editSet') });
    const reps = within(dialog).getByRole('textbox', { name: t('set.reps') });
    await user.clear(reps);
    await user.type(reps, '8');
    await user.click(within(dialog).getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() => expect(screen.getByText('100 kg × 8')).toBeTruthy());
    // The exercise name of the session opens its history (SCR-022 entry).
    await user.click(screen.getByRole('link', { name: 'Împins la piept' }));
    const item = (await screen.findByText('100 kg × 8')).closest('li') as HTMLElement;
    expect(within(item).getByText('126,67 kg')).toBeTruthy();
    expect(screen.queryByText('100 kg × 5')).toBeNull();
    expect(screen.queryByText('116,67 kg')).toBeNull();
  });

  test('UIAC-SCR060-05 an exercise with no confirmed set shows "Niciun set înregistrat pentru acest exercițiu"', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    expect(await screen.findByText(t('exerciseHistory.empty'))).toBeTruthy();
    expect(screen.queryByText(LABEL)).toBeNull();
  });

  test('RT-36 a path that is not an exercise id opens the page-not-found screen', async () => {
    renderStrength({ route: '/antrenamente/exercitiu/nu-este-un-id', width, strength: fakeStrength() });
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
  });
});
