// SCR-053 Import 4/5 — preview (screens.md; ui-tests.md §3) at 390 and 1280 px with the in-memory transfer fake:
// original cells next to the interpretation (UIAC-SCR053-01, TV-024), an unknown unit needs confirmation
// (UIAC-SCR053-02), a manual set on the same date and exercise is a possible duplicate (UIAC-SCR053-03, T-222 UI
// half), and no cancel or Back while sending or unconfirmed, with one retry on the same operation id (UIAC-SCR053-04,
// RV3-006, T-118 client half). Below 600 px (`--bp-sm`) each row is a list item card with the table's labels; from
// 600 px it is the table (screens.md SCR-053 Accessibility; ui-tests.md §7; G-076).
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { fakeTransfer } from '../fakes/transfer.ts';
import { expectHeadingOutline, BOTH_WIDTHS } from '../setup.tsx';
import { importLabel, renderTransfer, resetTransfer, setOnline, toPreview } from './transfer-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/transfer.ts';

afterEach(async () => {
  setOnline(true);
  await resetTransfer();
});

/** The preview rows: the table's body rows from 600 px, the cards of the preview list below it. */
const previewRows = (): HTMLElement[] => {
  const table = screen.queryByRole('table');
  if (table) return within(table).getAllByRole('row').slice(1);
  const list = screen.getByRole('list', { name: t('import.previewTitle') });
  return within(list)
    .getAllByRole('listitem')
    .filter((item) => item.parentElement === list);
};

const rowOf = (cell: string): HTMLElement => {
  const found = previewRows().find((row) => within(row).queryAllByText(cell).length > 0);
  if (!found) throw new Error(`no preview row holds ${cell}`);
  return found;
};

describe.each(BOTH_WIDTHS)('SCR-053 at %i px', (width) => {
  test('UIAC-SCR053-01 TV-024 day-first shows the original "03/04/2026" and "3 apr. 2026"', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    await toPreview(user, '03/04/2026;Genuflexiuni;60;kg;5\n', {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
    });
    expectHeadingOutline();
    const row = rowOf('03/04/2026');
    expect(within(row).getByText('3 apr. 2026')).toBeTruthy();
    expect(within(row).getByText(t('import.status.ready'))).toBeTruthy();
    expect(screen.getByText(t('import.counts', { ready: '1', confirm: '0', dup: '0', possible: '0' }))).toBeTruthy();
    expect(screen.getByRole('button', { name: importLabel(1) })).toBeTruthy();
  });

  test('UIAC-SCR053-02 unit "kgs?" from a column needs confirmation and keeps the original cell', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    await toPreview(user, '03/04/2026;Genuflexiuni;60;kgs?;5\n04/04/2026;Genuflexiuni;62,5;kg;5\n', {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
    });
    const row = rowOf('kgs?');
    expect(within(row).getByText(t('import.status.confirm'))).toBeTruthy();
    expect(screen.getByRole('button', { name: importLabel(1) })).toBeTruthy();
    // The person confirms the row with a unit; it becomes ready and counts.
    await user.click(within(row).getByRole('button', { name: rowName('import.confirmRow') }));
    const dialog = await screen.findByRole('dialog', { name: t('import.row', { n: '1' }) });
    expect(within(dialog).getByText('kgs?')).toBeTruthy();
    await user.click(within(dialog).getByRole('radio', { name: 'kg' }));
    await user.click(within(dialog).getByRole('button', { name: t('import.confirmRow') }));
    expect(await screen.findByRole('button', { name: importLabel(2) })).toBeTruthy();
  });

  // Audit P5-23: a changed row dialog asks before it closes; an untouched one does not.
  test('Escape on a changed row dialog asks first; keeping stays with the input', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    await toPreview(user, '03/04/2026;Genuflexiuni;60;kgs?;5\n', {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
    });
    const open = () => user.click(within(rowOf('kgs?')).getByRole('button', { name: rowName('import.confirmRow') }));
    const name = t('import.row', { n: '1' });
    await open();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name })).toBeNull());
    await open();
    const dialog = await screen.findByRole('dialog', { name });
    await user.click(within(dialog).getByRole('radio', { name: 'kg' }));
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: t('dialog.discard.keep') }));
    expect(
      within(screen.getByRole('dialog', { name })).getByRole<HTMLInputElement>('radio', { name: 'kg' }).checked,
    ).toBe(true);
    await user.keyboard('{Escape}');
    await user.click(await screen.findByRole('button', { name: t('dialog.discard.confirm') }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name })).toBeNull());
    expect(screen.getByRole('button', { name: importLabel(0) })).toBeTruthy();
  });

  test('UIAC-SCR053-03 T-222 a manual set on the date is "Posibil duplicat" and counts only after "Importă oricum"', async () => {
    const transfer = fakeTransfer();
    const squat = transfer.seedExercise('Genuflexiuni');
    transfer.loggedOn.push({ date: '2026-04-03' as CivilDate, exerciseId: squat.id });
    const { user } = renderTransfer({ width, transfer });
    await toPreview(user, '03/04/2026;Genuflexiuni;60;kg;5\n04/04/2026;Genuflexiuni;62,5;kg;5\n', {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
    });
    const row = rowOf('03/04/2026');
    expect(within(row).getByText(t('import.status.possible'))).toBeTruthy();
    expect(screen.getByRole('button', { name: importLabel(1) })).toBeTruthy();
    await user.click(within(row).getByRole('button', { name: rowName('import.importAnyway') }));
    // The pressed button left with the old row state: the row keeps the focus.
    await waitFor(() => expect(document.activeElement?.closest('[data-row]')).toBeTruthy());
    expect(await screen.findByRole('button', { name: importLabel(2) })).toBeTruthy();
    await user.click(await screen.findByRole('button', { name: importLabel(2) }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    const sets = transfer.importCalls[0]?.payload.sessions.flatMap((s) => s.sets) ?? [];
    expect(sets).toHaveLength(2);
    expect(sets.every((s) => s.excludedFromComparison)).toBe(true);
  });

  test('UIAC-SCR053-04 T-118 while sending and after a timeout there is no cancel or Back; the retry reuses the id', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    await toPreview(user, '03/04/2026;Genuflexiuni;60;kg;5\n', {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
    });
    let release: () => void = () => undefined;
    transfer.importGate = new Promise<void>((resolve) => {
      release = resolve;
    });
    transfer.importFault = 'lose_answer';
    await user.click(await screen.findByRole('button', { name: importLabel(1) }));
    expect(await screen.findByText(t('import.importing'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('import.cancel') })).toBeNull();
    expect(screen.queryByRole('link', { name: t('action.back') })).toBeNull();
    expect(screen.queryByRole('button', { name: t('action.back') })).toBeNull();
    release();
    expect(await screen.findByText(t('import.unconfirmed'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('import.cancel') })).toBeNull();
    expect(screen.queryByRole('link', { name: t('action.back') })).toBeNull();
    const actions = screen
      .getAllByRole('button')
      .filter((b) => b.closest('dialog') === null && !previewRows().some((row) => row.contains(b)));
    expect(actions.map((b) => b.textContent)).toEqual([t('action.retry')]);
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(transfer.importCalls).toHaveLength(2);
    expect(transfer.importCalls[1]?.operationId).toBe(transfer.importCalls[0]?.operationId);
    expect(transfer.importCalls[1]?.payload).toEqual(transfer.importCalls[0]?.payload);
    expect(transfer.storedSets).toBe(1);
  });

  test(`ui-tests.md §7 G-076 at ${width} px the preview is ${width < 600 ? 'a list of cards' : 'a table'} with the same labels`, async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    await toPreview(user, '03/04/2026;Genuflexiuni;60;kg;5\n04/04/2026;Genuflexiuni;62,5;kgs?;5\n', {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
    });
    const labels = [t('import.rowHeader'), t('import.original'), t('import.interpreted'), t('import.status')];
    if (width < 600) {
      expect(screen.queryByRole('table')).toBeNull();
      const cards = previewRows();
      expect(cards).toHaveLength(2);
      for (const card of cards) {
        expect(card.tagName).toBe('LI');
        for (const label of labels) expect(within(card).getByText(label)).toBeTruthy();
      }
      expect(within(rowOf('kgs?')).getByText(t('import.status.confirm'))).toBeTruthy();
    } else {
      const table = screen.getByRole('table');
      expect(
        within(table)
          .getAllByRole('columnheader')
          .map((h) => h.textContent),
      ).toEqual(labels);
      expect(previewRows()).toHaveLength(2);
      expect(screen.queryByRole('list', { name: t('import.previewTitle') })).toBeNull();
    }
  });

  test('offline: the preview says it needs a connection and "Importă" stays blocked', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    setOnline(false);
    window.dispatchEvent(new Event('offline'));
    await toPreview(user, '03/04/2026;Genuflexiuni;60;kg;5\n', {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
    });
    expect(screen.getAllByText(t('import.needsOnline')).length).toBeGreaterThan(0);
    expect(transfer.importCalls).toHaveLength(0);
  });

  test('an earlier step opened while the import is unanswered leads back to the preview', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    await toPreview(user, '03/04/2026;Genuflexiuni;60;kg;5\n', {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
    });
    transfer.importFault = 'lose_answer';
    await user.click(await screen.findByRole('button', { name: importLabel(1) }));
    await screen.findByText(t('import.unconfirmed'));
    await act(async () => {
      window.history.back();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(await screen.findByText(t('import.unconfirmed'))).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: t('import.exTitle') })).toBeNull();
  });
});

test('WCAG 2.4.3 G-076 a focused row action removed when the width crosses 600 px leaves focus on the preview rows', async () => {
  const transfer = fakeTransfer();
  transfer.seedExercise('Genuflexiuni');
  const { user } = renderTransfer({ width: 1280, transfer });
  // A window the test resizes: the media query answers for `width` and tells its listeners when it changes.
  let width = 1280;
  const listeners = new Set<() => void>();
  window.matchMedia = (query: string) =>
    ({
      get matches() {
        return width >= Number.parseFloat(/min-width:\s*(\d+)/.exec(query)?.[1] ?? '0');
      },
      media: query,
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }) as unknown as MediaQueryList;
  await toPreview(user, '03/04/2026;Genuflexiuni;60;kgs?;5\n', {
    Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
  });
  const action = within(screen.getByRole('table')).getByRole('button', { name: rowName('import.confirmRow') });
  action.focus();
  expect(document.activeElement).toBe(action);
  act(() => {
    width = 390;
    for (const listener of listeners) listener();
  });
  expect(screen.queryByRole('table')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('list', { name: t('import.previewTitle') }));
});
