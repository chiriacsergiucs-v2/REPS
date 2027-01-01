// SCR-051 Import 2/5 — columns (screens.md; ui-tests.md §3) at 390 and 1280 px: a missing required column blocks
// "Continuă" and is announced (UIAC-SCR051-01); a chosen column shows a sample value.
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeTransfer } from '../fakes/transfer.ts';
import { expectHeadingOutline, WIDTHS } from '../setup.tsx';
import {
  chooseFile,
  chooseFormat,
  continueButton,
  csvFile,
  importLabel,
  linkLabel,
  mapColumns,
  renderTransfer,
  resetTransfer,
} from './transfer-render.tsx';
import '../modules/transfer.ts';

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
    // The missing column is marked and takes the focus; the chosen ones are not marked.
    const reps = screen.getByRole('combobox', { name: t('import.field.reps') });
    expect(reps.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(reps);
    expect(screen.getByRole('combobox', { name: t('import.field.date') }).getAttribute('aria-invalid')).toBeNull();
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

  const toColumns = async (user: ReturnType<typeof renderTransfer>['user']) => {
    await chooseFile(user, csvFile('03/04/2026;Ramat cu bara;5;kg;8\n'));
    await chooseFormat(user, {
      delimiter: t('import.delimiter.semicolon'),
      dateOrder: t('import.date.dmy'),
      decimal: t('import.decimal.comma'),
    });
    await user.click(continueButton());
    await mapColumns(user, { date: 1, exercise: 2, load: 3, unit: 4, reps: 5 });
  };
  const reading = () => within(screen.getByRole('radiogroup', { name: t('import.loadReading') }));

  test('UIAC-SCR051-02 BR-038 the load reading is never preselected; "plates per side" needs the bar and collar masses', async () => {
    const { user } = renderTransfer({ width, transfer: fakeTransfer() });
    await toColumns(user);
    expect(reading().getByRole('radio', { name: t('import.loadTotal') })).toHaveProperty('checked', false);
    expect(reading().getByRole('radio', { name: t('import.loadPerSide') })).toHaveProperty('checked', false);
    expect(screen.queryByRole('textbox', { name: t('import.barMass') })).toBeNull();
    expect(continueButton().getAttribute('aria-disabled')).toBeNull(); // no choice: loads as recorded (D-346)
    await user.click(reading().getByRole('radio', { name: t('import.loadPerSide') }));
    const bar = screen.getByRole('textbox', { name: t('import.barMass') });
    const collars = screen.getByRole('textbox', { name: t('import.collarsMass') });
    expect((bar as HTMLInputElement).value).toBe('');
    expect((collars as HTMLInputElement).value).toBe('');
    expect(continueButton().getAttribute('aria-disabled')).toBe('true');
    await user.click(continueButton());
    expect((await screen.findByRole('alert')).textContent).toBe(t('import.loadReadingMissing'));
    await user.type(bar, '-20');
    expect(await screen.findByText(t('form.notNegative'))).toBeTruthy();
    await user.clear(bar);
    await user.type(bar, '20');
    await user.type(collars, '5');
    expect(continueButton().getAttribute('aria-disabled')).toBeNull();
    await user.click(reading().getByRole('radio', { name: t('import.loadTotal') }));
    expect(screen.queryByRole('textbox', { name: t('import.barMass') })).toBeNull();
    expect(continueButton().getAttribute('aria-disabled')).toBeNull();
  });

  test.each([
    ['import.loadPerSide', '35'],
    ['import.loadTotal', '5'],
  ] as const)('UIAC-SCR051-03 TV-017 with "%s" a load of 5 previews and is sent as %s kg', async (choice, expected) => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Ramat cu bara');
    const { user } = renderTransfer({ width, transfer });
    await toColumns(user);
    await user.click(reading().getByRole('radio', { name: t(choice) }));
    if (choice === 'import.loadPerSide') {
      await user.type(screen.getByRole('textbox', { name: t('import.barMass') }), '20');
      await user.type(screen.getByRole('textbox', { name: t('import.collarsMass') }), '5');
    }
    await user.click(continueButton());
    await screen.findByRole('heading', { level: 2, name: t('import.exTitle') });
    await linkLabel(user, 'Ramat cu bara', t('import.exSuggested', { name: 'Ramat cu bara' }));
    await user.click(continueButton());
    await screen.findByRole('heading', { level: 2, name: t('import.previewTitle') });
    expect(await screen.findAllByText(t('set.summary', { load: expected, unit: 'kg', reps: '8' }))).not.toHaveLength(0);
    await user.click(await screen.findByRole('button', { name: importLabel(1) }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(transfer.importCalls[0]?.payload.sessions[0]?.sets[0]?.loadValue).toBe(expected);
  });
});
