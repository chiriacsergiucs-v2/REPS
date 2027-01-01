// SCR-052 Import 3/5 — exercises (screens.md; ui-tests.md §3) at 390 and 1280 px: an unlinked label carries its note
// (UIAC-SCR052-01) and an exact-name match is suggested but never preselected (UIAC-SCR052-02, C-TR-09, BR-040).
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
  linkLabel,
  mapColumns,
  renderTransfer,
  resetTransfer,
} from './transfer-render.tsx';
import '../modules/transfer.ts';

afterEach(async () => {
  await resetTransfer();
});

const FILE = '12.11.2026;Ramat cu haltera;40;kg;8\n12.11.2026;Fandări;20;kg;10\n';

async function toExercises(user: Parameters<typeof chooseFile>[0]) {
  await chooseFile(user, csvFile(FILE));
  await chooseFormat(user, {
    delimiter: t('import.delimiter.semicolon'),
    dateOrder: t('import.date.dmy'),
    decimal: t('import.decimal.comma'),
  });
  await user.click(continueButton());
  await mapColumns(user, { date: 1, exercise: 2, load: 3, unit: 4, reps: 5 });
  await user.click(continueButton());
  expect(await screen.findByRole('heading', { level: 2, name: t('import.exTitle') })).toBeTruthy();
}

describe.each(WIDTHS)('SCR-052 at %i px', (width) => {
  test('UIAC-SCR052-01 "Ramat cu haltera" left unlinked shows the note next to it', async () => {
    const { user } = renderTransfer({ width, transfer: fakeTransfer() });
    await toExercises(user);
    expectHeadingOutline();
    await linkLabel(user, 'Ramat cu haltera', t('import.exLeave'));
    const group = screen.getByRole('group', { name: 'Ramat cu haltera' });
    expect(within(group).getByText(t('import.exUnlinkedNote'))).toBeTruthy();
    expect(within(group).getByText('1 rând')).toBeTruthy();
    await linkLabel(user, 'Ramat cu haltera', t('import.exCreate', { label: 'Ramat cu haltera' }));
    expect(within(group).queryByText(t('import.exUnlinkedNote'))).toBeNull();
  });

  test('UIAC-SCR052-02 an existing "Ramat cu haltera" is suggested as an exact match but not selected', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Ramat cu haltera');
    const { user } = renderTransfer({ width, transfer });
    await toExercises(user);
    const group = await screen.findByRole('group', { name: 'Ramat cu haltera' });
    const suggested = within(group).getByRole('radio', { name: t('import.exSuggested', { name: 'Ramat cu haltera' }) });
    expect((suggested as HTMLInputElement).checked).toBe(false);
    expect(
      within(group)
        .getAllByRole('radio')
        .every((r) => !(r as HTMLInputElement).checked),
    ).toBe(true);
    // A label with no exact match offers "Alege un exercițiu" instead (C-TR-09: exact names only).
    const other = screen.getByRole('group', { name: 'Fandări' });
    const choose = () =>
      within(other).getByRole('button', {
        name: t('a11y.itemAction', { action: t('import.exChoose'), item: 'Fandări' }),
      });
    expect(within(other).queryByRole('radio', { name: t('import.exChoose') })).toBeNull();
    // Arrow keys move and select the radios; none of them opens the exercise dialog.
    await user.click(within(other).getByRole('radio', { name: t('import.exLeave') }));
    await user.keyboard('{ArrowUp}{ArrowDown}{ArrowDown}{ArrowUp}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(choose());
    const dialog = await screen.findByRole('dialog', { name: t('import.exChoose') });
    await user.click(within(dialog).getByRole('button', { name: 'Ramat cu haltera' }));
    expect(
      await within(other).findByRole('radio', { name: t('import.exLinked', { name: 'Ramat cu haltera' }) }),
    ).toBeTruthy();
  });

  test('an exercise picked by hand can be changed', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Presa');
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width, transfer });
    await toExercises(user);
    const group = await screen.findByRole('group', { name: 'Fandări' });
    await user.click(
      within(group).getByRole('button', {
        name: t('a11y.itemAction', { action: t('import.exChoose'), item: 'Fandări' }),
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Presa' }));
    await user.click(
      within(group).getByRole('button', {
        name: t('a11y.itemAction', { action: t('import.exChange'), item: 'Fandări' }),
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Genuflexiuni' }));
    expect(within(group).getByRole('radio', { name: t('import.exLinked', { name: 'Genuflexiuni' }) })).toBeTruthy();
  });
});
