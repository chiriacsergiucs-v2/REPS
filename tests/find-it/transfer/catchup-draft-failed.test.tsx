// P1-59 (audit batch B037), web: a refused save of the import draft shows an alert with retry, and a retry that saves
// removes it. UI audit B3: the import progress names every step and marks the current one.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT } from '../setup.tsx';
import {
  chooseFile,
  chooseFormat,
  continueButton,
  csvFile,
  renderTransfer,
  resetTransfer,
} from './transfer-render.tsx';
import '../modules/transfer.ts';

afterEach(resetTransfer);

const FORMAT = () => ({
  delimiter: t('import.delimiter.semicolon'),
  dateOrder: t('import.date.dmy'),
  decimal: t('import.decimal.comma'),
});

test('a refused draft save shows the alert; retry saves and the alert goes', async () => {
  const transfer = fakeTransfer();
  const save = transfer.saveImportDraft;
  transfer.saveImportDraft = async () => err({ kind: 'storage_unavailable' });
  const { user } = renderTransfer({ width: 390, transfer });
  await chooseFile(user, csvFile('03/04/2026;Genuflexiuni;60;kg;5\n'));
  await chooseFormat(user, FORMAT());
  // By its text: the past-imports section of the same step has its own read alert (no backend in this test).
  const alert = await screen.findByText(t('import.draftFailed'));
  expect(alert.getAttribute('role')).toBe('alert');
  expect(transfer.drafts.get(CLIENT.id)).toBeUndefined();
  transfer.saveImportDraft = save;
  await user.click(within(alert).getByRole('button', { name: t('action.retry') }));
  await waitFor(() => expect(screen.queryByText(t('import.draftFailed'))).toBeNull());
  expect(transfer.drafts.get(CLIENT.id)?.file.name).toBe('antrenamente.csv');
});

test('the progress lists five steps and moves the current mark with the wizard', async () => {
  const { user } = renderTransfer({ width: 390, transfer: fakeTransfer() });
  await chooseFile(user, csvFile('03/04/2026;Genuflexiuni;60;kg;5\n'));
  await chooseFormat(user, FORMAT());
  const names = [1, 2, 3, 4, 5].map((n) => t(`import.stepName.${n}` as 'import.stepName.1'));
  const current = (step: number) => {
    const counter = screen.getByText(t('import.step', { n: String(step) }));
    const steps = within(counter.parentElement as HTMLElement).getAllByRole('listitem');
    expect(steps.map((item) => item.textContent)).toEqual(names);
    expect(steps.map((item) => item.getAttribute('aria-current'))).toEqual(
      names.map((_, i) => (i === step - 1 ? 'step' : null)),
    );
  };
  current(1);
  await user.click(continueButton());
  await screen.findByRole('heading', { level: 2, name: t('import.mapTitle') });
  current(2);
});
