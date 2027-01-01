// SCR-053 import preview, parity with the phone (Task 709): the same CSV text gives the same counts, statuses and
// `importWorkouts` payload here as in apps/mobile/tests/ui/transfer-preview-parity.test.tsx (CANONICAL_SETS is the same
// literal in both), and a retry after "unconfirmed" resends the same operation id and payload (BR-019).
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeTransfer } from '../fakes/transfer.ts';
import { BOTH_WIDTHS } from '../setup.tsx';
import { importLabel, renderTransfer, resetTransfer, setOnline, toPreview } from './transfer-render.tsx';
import '../modules/transfer.ts';

afterEach(async () => {
  setOnline(true);
  await resetTransfer();
});

const CSV = '03/04/2026;Genuflexiuni;60;kg;5\n04/04/2026;Genuflexiuni;62,5;kg;5\n';
const CANONICAL_SETS = [
  { date: '2026-04-03', load: '60', unit: 'kg', reps: 5 },
  { date: '2026-04-04', load: '62.5', unit: 'kg', reps: 5 },
];

/** The preview rows: the table's body rows from 600 px, the cards of the preview list below it (as scr-053.test.tsx). */
const previewRows = (): HTMLElement[] => {
  const table = screen.queryByRole('table');
  if (table) return within(table).getAllByRole('row').slice(1);
  const list = screen.getByRole('list', { name: t('import.previewTitle') });
  return within(list)
    .getAllByRole('listitem')
    .filter((item) => item.parentElement === list);
};

describe.each(BOTH_WIDTHS)('SCR-053 parity with the phone at %i px', (width) => {
  test('T-194 the CSV gives "Gata: 2" and the canonical importWorkouts payload', async () => {
    const transfer = fakeTransfer();
    const squat = transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    await toPreview(user, CSV, { Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }) });
    expect(screen.getByText(t('import.counts', { ready: '2', confirm: '0', dup: '0', possible: '0' }))).toBeTruthy();
    expect(previewRows()).toHaveLength(2);
    for (const row of previewRows()) expect(within(row).getByText(t('import.status.ready'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: importLabel(2) }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(transfer.importCalls).toHaveLength(1);
    const payload = transfer.importCalls[0]?.payload;
    expect(payload?.newExercises).toEqual([]);
    expect(
      payload?.sessions.map((s) => ({
        date: s.sessionDate,
        sets: s.sets.map((x) => ({
          exercise: x.exerciseRef,
          position: x.position,
          load: x.loadValue,
          unit: x.loadUnit,
          reps: x.reps,
          excluded: x.excludedFromComparison,
        })),
      })),
    ).toEqual(
      CANONICAL_SETS.map((s) => ({
        date: s.date,
        sets: [{ exercise: squat.id, position: 1, load: s.load, unit: s.unit, reps: s.reps, excluded: true }],
      })),
    );
    expect(payload?.rows.map((r) => [r.rowNumber, r.outcome])).toEqual([
      [1, 'imported'],
      [2, 'imported'],
    ]);
  });

  test('T-195 a retry after "unconfirmed" resends the same operation id and payload', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    await toPreview(user, CSV, { Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }) });
    transfer.importFault = 'unconfirmed';
    await user.click(screen.getByRole('button', { name: importLabel(2) }));
    expect(await screen.findByText(t('import.unconfirmed'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(transfer.importCalls).toHaveLength(2);
    expect(transfer.importCalls[1]?.operationId).toBe(transfer.importCalls[0]?.operationId);
    expect(transfer.importCalls[1]?.payload).toEqual(transfer.importCalls[0]?.payload);
  });
});
