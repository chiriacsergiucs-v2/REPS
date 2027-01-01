// SCR-060 personal records (WP-100; F-096; screens.md; ui-tests.md §3) at 390 and 1280 px with the in-memory strength
// fake: the three records with their dates (UIAC-SCR060-02, T-305), the new-record mark (UIAC-SCR060-03, AC-F096-04)
// and the records after a set is deleted (AC-F096-06).
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeStrength } from '../fakes/strength.ts';
import { WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

const recordsOf = async (): Promise<HTMLElement> =>
  (await screen.findByRole('heading', { level: 2, name: t('exerciseHistory.records') })).closest(
    'section',
  ) as HTMLElement;
const valueOf = (section: HTMLElement, label: string): string =>
  (within(section).getByText(label).nextElementSibling as HTMLElement).textContent ?? '';

describe.each(WIDTHS)('SCR-060 records at %i px', (width) => {
  test('UIAC-SCR060-02 T-305 sets of 80 kg × 5 and 90 kg × 3 show the heaviest 90 kg and the best estimate 99 kg with their dates', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise: bench, load: '80', unit: 'kg', reps: 5 }] });
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: bench, load: '90', unit: 'kg', reps: 3 }] });
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    const section = await recordsOf();
    expect(valueOf(section, t('exerciseHistory.heaviest'))).toMatch(/^90 kg · 7 dec\./);
    expect(valueOf(section, t('exerciseHistory.bestEstimate'))).toMatch(/^99 kg · 7 dec\./);
    // The estimate keeps its model name and version (AC-F096-03).
    expect(valueOf(section, t('exerciseHistory.bestEstimate'))).toContain(
      t('exerciseHistory.estimate', { model: 'Epley', version: 'v1' }),
    );
  });

  test('AC-F096-02 T-305 one session of 80 kg × 5 twice shows the best volume 800 kg·repetări from that session', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({
      date: '2026-12-01',
      sets: [
        { exercise: bench, load: '80', unit: 'kg', reps: 5 },
        { exercise: bench, load: '80', unit: 'kg', reps: 5 },
      ],
    });
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: bench, load: '90', unit: 'kg', reps: 3 }] });
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    const section = await recordsOf();
    expect(valueOf(section, t('exerciseHistory.bestVolume'))).toBe(
      `${t('exerciseHistory.volume', { value: '800' })} · 1 dec.`,
    );
  });

  test('UIAC-SCR060-03 T-305 a set heavier than the earlier ones shows "Record nou"; the first set and a tie show none', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise: bench, load: '90', unit: 'kg', reps: 3 }] });
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: bench, load: '92.5', unit: 'kg', reps: 3 }] });
    strength.seedSession({ date: '2026-12-14', sets: [{ exercise: bench, load: '92.5', unit: 'kg', reps: 3 }] });
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    await recordsOf();
    const marks = screen.getAllByText(t('exerciseHistory.newRecord'));
    expect(marks).toHaveLength(1);
    const row = marks[0]?.closest('li') as HTMLElement;
    expect(within(row).getByText('92,5 kg × 3')).toBeTruthy();
    expect(within(row).getByRole('link').textContent).toBe('7 dec.');
  });

  test('AC-F096-06 after the record set is deleted from its session the records show the next best confirmed values', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise: bench, load: '80', unit: 'kg', reps: 5 }] });
    const top = strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: bench, load: '90', unit: 'kg', reps: 3 },
        { exercise: bench, load: '60', unit: 'kg', reps: 8 },
      ],
    });
    const { user } = renderStrength({ route: `/antrenamente/sesiune/${top.id}`, width, strength });
    await screen.findByText('90 kg × 3');
    await user.click(screen.getAllByRole('button', { name: rowName('active.deleteSet') })[0] as HTMLElement);
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('action.delete') }));
    await waitFor(() => expect(screen.queryByText('90 kg × 3')).toBeNull());
    await user.click(screen.getByRole('link', { name: 'Împins la piept' }));
    const section = await recordsOf();
    expect(valueOf(section, t('exerciseHistory.heaviest'))).toMatch(/^80 kg · 1 dec\./);
  });

  test('an exercise whose only sets have no load shows no records section and no zero', async () => {
    const strength = fakeStrength();
    const pull = strength.seedExercise('Tracțiuni');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise: pull, load: '0', unit: 'kg', reps: 8 }] });
    renderStrength({ route: `/antrenamente/exercitiu/${pull.id}`, width, strength });
    await screen.findByText('0 kg × 8');
    expect(screen.queryByRole('heading', { level: 2, name: t('exerciseHistory.records') })).toBeNull();
  });
});
