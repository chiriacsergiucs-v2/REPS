// SCR-051 Import 2/5 — columns (screens.md; ui-tests.md §3) at 390 and 1280 px: a missing required column blocks
// "Continuă" and is announced (UIAC-SCR051-01); a chosen column shows a sample value.
import { screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '../../../src/platform/i18n/index.ts';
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

describe.each(WIDTHS)('SCR-051 at %i px', (width) => {
  test('UIAC-SCR051-01 no reps column: "Continuă" announces "Alege coloanele obligatorii: Repetările."', async () => {
    const { user } = renderTransfer({ width, transfer: fakeTransfer() });
    await chooseFile(user, csvFile('12.11.2026;Genuflexiuni;60;kg;5\n'));
    await chooseFormat(user, {
      delimiter: t('import.delimiter.semicolon'),
      dateOrder: t('import.date.dmy'),
      decimal: t('import.decimal.comma'),
    });
    await user.click(continueButton());
    expect(await screen.findByRole('heading', { level: 2, name: t('import.mapTitle') })).toBeTruthy();
    expectHeadingOutline();
    const pick = (label: string, n: number) =>
      user.selectOptions(screen.getByRole('combobox', { name: label }), t('import.columnN', { n: String(n) }));
    await pick(t('import.field.date'), 1);
    expect(screen.getByText(t('import.sample', { value: '12.11.2026' }))).toBeTruthy();
    await pick(t('import.field.exercise'), 2);
    await pick(t('import.field.load'), 3);
    await user.click(screen.getByRole('radio', { name: t('import.unitFixed') }));
    await user.click(screen.getByRole('radio', { name: 'kg' }));
    const message = t('import.requiredMissing', { fields: t('import.field.reps') });
    expect(message).toBe('Alege coloanele obligatorii: Repetările.');
    expect(continueButton().getAttribute('aria-disabled')).toBe('true');
    await user.click(continueButton());
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(screen.getByRole('heading', { level: 2, name: t('import.mapTitle') })).toBeTruthy();
    await pick(t('import.field.reps'), 5);
    expect(continueButton().getAttribute('aria-disabled')).toBeNull();
    await user.click(continueButton());
    expect(await screen.findByRole('heading', { level: 2, name: t('import.exTitle') })).toBeTruthy();
  });

  test('G-074 with "Prima linie este antet" the columns carry the header names and the sample skips row 1', async () => {
    const { user } = renderTransfer({ width, transfer: fakeTransfer() });
    await chooseFile(user, csvFile('Data;Exercițiul;Kg;Rep\n12.11.2026;Genuflexiuni;60;5\n'));
    await user.click(await screen.findByRole('checkbox', { name: t('import.hasHeader') }));
    await chooseFormat(user, {
      delimiter: t('import.delimiter.semicolon'),
      dateOrder: t('import.date.dmy'),
      decimal: t('import.decimal.comma'),
    });
    await user.click(continueButton());
    await screen.findByRole('heading', { level: 2, name: t('import.mapTitle') });
    await user.selectOptions(
      screen.getByRole('combobox', { name: t('import.field.date') }),
      t('import.columnNamed', { n: '1', name: 'Data' }),
    );
    expect(screen.getByText(t('import.sample', { value: '12.11.2026' }))).toBeTruthy();
    expect(screen.queryByText(t('import.sample', { value: 'Data' }))).toBeNull();
  });
});
