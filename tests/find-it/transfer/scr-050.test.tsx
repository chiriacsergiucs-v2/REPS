// SCR-050 Import 1/5 — file and format (screens.md; ui-tests.md §3) at 390 and 1280 px with the in-memory transfer
// fake: no format preselected (UIAC-SCR050-01, BR-038), a binary file (UIAC-SCR050-02), the keyboard-scrollable raw
// table (UIAC-SCR050-03) and hostile cells shown as text only (T-117).
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { expectHeadingOutline, WIDTHS } from '../setup.tsx';
import {
  chooseFile,
  chooseFormat,
  continueButton,
  csvFile,
  renderTransfer,
  resetTransfer,
} from './transfer-render.tsx';

afterEach(async () => {
  await resetTransfer();
});

describe.each(WIDTHS)('SCR-050 at %i px', (width) => {
  test('UIAC-SCR050-01 a chosen file with no format: "Continuă" is aria-disabled and no radio is checked', async () => {
    const { user } = renderTransfer({ width, transfer: fakeTransfer() });
    expect(await screen.findByRole('heading', { level: 1, name: t('import.title') })).toBeTruthy();
    expectHeadingOutline();
    expect(screen.getByText(t('import.localNote'))).toBeTruthy();
    await chooseFile(user, csvFile('12.11.2026;Genuflexiuni;60;kg;5\n'));
    expect(await screen.findByText('antrenamente.csv')).toBeTruthy();
    expect(screen.getAllByRole('radio').every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
    expect(continueButton().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText(t('import.formatHint'))).toBeTruthy();
    await chooseFormat(user, {
      delimiter: t('import.delimiter.semicolon'),
      dateOrder: t('import.date.dmy'),
      decimal: t('import.decimal.comma'),
    });
    expect(continueButton().getAttribute('aria-disabled')).toBeNull();
  });

  test('UIAC-SCR050-04 (G-074, BR-038) "Prima linie este antet" is a choice never preselected; chosen, row 1 names the columns, not data', async () => {
    const { user } = renderTransfer({ width, transfer: fakeTransfer() });
    await chooseFile(user, csvFile('Data;Exercițiul\n12.11.2026;Genuflexiuni\n'));
    const box = (await screen.findByRole('checkbox', { name: t('import.hasHeader') })) as HTMLInputElement;
    expect(t('import.hasHeader')).toBe('Prima linie este antet');
    expect(box.checked).toBe(false);
    await chooseFormat(user, {
      delimiter: t('import.delimiter.semicolon'),
      dateOrder: t('import.date.dmy'),
      decimal: t('import.decimal.comma'),
    });
    expect(box.checked).toBe(false);
    const region = screen.getByRole('region', { name: t('import.rawRows') });
    expect(within(region).getAllByRole('row')).toHaveLength(3); // column row, "Data;Exercițiul", one data row
    await user.click(box);
    expect(box.checked).toBe(true);
    expect(within(region).getAllByRole('row')).toHaveLength(2);
    expect(
      within(region).getByRole('columnheader', { name: t('import.columnNamed', { n: '2', name: 'Exercițiul' }) }),
    ).toBeTruthy();
    expect(continueButton().getAttribute('aria-disabled')).toBeNull();
  });

  test('UIAC-SCR050-02 a binary file shows "Acest fișier nu poate fi citit ca CSV."', async () => {
    const { user } = renderTransfer({ width, transfer: fakeTransfer() });
    const bytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00, 0xff, 0xfe]);
    await chooseFile(user, new File([bytes], 'arhiva.csv', { type: 'text/csv' }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('import.unreadable'));
    expect(screen.queryByRole('radiogroup', { name: t('import.delimiter') })).toBeNull();
  });

  test('UIAC-SCR050-03 a 12-column file: the raw rows are a keyboard-scrollable region inside the page', async () => {
    const { user } = renderTransfer({ width, transfer: fakeTransfer() });
    const line = Array.from({ length: 12 }, (_, i) => `celula${i + 1}`).join(';');
    await chooseFile(user, csvFile(`${line}\n${line}\n`));
    await chooseFormat(user, {
      delimiter: t('import.delimiter.semicolon'),
      dateOrder: t('import.date.dmy'),
      decimal: t('import.decimal.comma'),
    });
    const region = screen.getByRole('region', { name: t('import.rawRows') });
    expect(region.tabIndex).toBe(0);
    expect(region.className).toContain('import__scroll');
    expect(within(region).getAllByRole('columnheader')).toHaveLength(12);
    expect(within(region).getByRole('columnheader', { name: t('import.columnN', { n: '12' }) })).toBeTruthy();
    // jsdom has no layout: the page keeps no wider-than-viewport element outside the scroll region (B5).
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });

  test('T-117 formula-like and markup cells are shown as plain text', async () => {
    const { user } = renderTransfer({ width, transfer: fakeTransfer() });
    await chooseFile(user, csvFile('=SUM(A1:A2);<img src=x onerror=alert(1)>;@cmd\n'));
    await chooseFormat(user, {
      delimiter: t('import.delimiter.semicolon'),
      dateOrder: t('import.date.dmy'),
      decimal: t('import.decimal.point'),
    });
    const region = screen.getByRole('region', { name: t('import.rawRows') });
    expect(within(region).getByText('=SUM(A1:A2)')).toBeTruthy();
    expect(within(region).getByText('<img src=x onerror=alert(1)>')).toBeTruthy();
    expect(within(region).queryByRole('img')).toBeNull();
  });
});
