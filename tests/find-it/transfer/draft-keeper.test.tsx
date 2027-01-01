// Row 39 (Task 796): the import draft (the whole file text) is written only when one of its pieces changed.
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { updateWizard } from '@reps/domain-transfer';
import { fakeTransfer } from '../fakes/transfer.ts';
import { chooseFile, chooseFormat, csvFile, renderTransfer, resetTransfer } from './transfer-render.tsx';
import '../modules/transfer.ts';

afterEach(resetTransfer);

test('an unrelated wizard change does not save the draft; a changed piece does', async () => {
  const transfer = fakeTransfer();
  const { user } = renderTransfer({ width: 390, transfer });
  await chooseFile(user, csvFile('03/04/2026;Genuflexiuni;60;kg;5\n'));
  await chooseFormat(user, {
    delimiter: t('import.delimiter.semicolon'),
    dateOrder: t('import.date.dmy'),
    decimal: t('import.decimal.comma'),
  });
  const saves = () => transfer.draftCalls.filter((c) => c === 'save').length;
  await waitFor(() => expect(saves()).toBeGreaterThan(0));
  const before = saves();
  await act(async () => updateWizard({ phase: 'editing', result: null, unreadable: false }));
  expect(saves()).toBe(before);
  const group = within(screen.getByRole('radiogroup', { name: t('import.decimal') }));
  await user.click(group.getByRole('radio', { name: t('import.decimal.point') }));
  await waitFor(() => expect(saves()).toBe(before + 1));
});
