// G-075 (D-453; ADR-010): the import wizard's same-device draft, found as a person finds it. A file and format chosen
// are kept; after a reload (a new render with the same device) SCR-050 offers "Reia importul" and resumes at the step
// the choices reached; "Renunță la import" and "Anulează importul" remove it; a sent import takes it with it; sign-out
// removes it; and the result of an import resent at launch is shown on SCR-054.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import {
  clearImportSession,
  keepSentImport,
  type ImportSummary,
} from '../../../apps/web/src/domains/transfer/index.ts';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT } from '../setup.tsx';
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
  toPreview,
} from './transfer-render.tsx';
import '../modules/transfer.ts';
import '../modules/identity.ts';

afterEach(async () => {
  await resetTransfer();
  clearImportSession();
});

const FILE = '03/04/2026;Genuflexiuni;60;kg;5\n';
const FORMAT = {
  delimiter: t('import.delimiter.semicolon'),
  dateOrder: t('import.date.dmy'),
  decimal: t('import.decimal.comma'),
};

/** A reload: the page is gone (wizard memory too), the device store (the fake's drafts) stays. */
async function reload(): Promise<void> {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 30));
  clearImportSession();
}

describe('G-075 import draft', () => {
  test('a chosen file and format are kept on the device; after a reload "Reia importul" resumes at the columns step', async () => {
    const transfer = fakeTransfer();
    const first = renderTransfer({ width: 390, transfer });
    await chooseFile(first.user, csvFile(FILE));
    await chooseFormat(first.user, FORMAT);
    await waitFor(() => expect(transfer.drafts.get(CLIENT.id)?.file.name).toBe('antrenamente.csv'));
    expect(transfer.drafts.get(CLIENT.id)?.format).toEqual({
      delimiter: 'semicolon',
      dateOrder: 'dmy',
      headerRow: false,
      decimalMark: 'comma',
    });
    expect(screen.getByText(t('import.draftNote'))).toBeTruthy();

    await reload();
    const second = renderTransfer({ width: 390, transfer });
    expect(await screen.findByText(t('import.resume.title'))).toBeTruthy();
    expect(screen.getByText(t('import.resume.file', { name: 'antrenamente.csv' }))).toBeTruthy();
    expect(screen.queryByText('antrenamente.csv')).toBeNull(); // the wizard holds nothing until resumed
    await second.user.click(screen.getByRole('button', { name: t('import.resume.continue') }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.mapTitle') })).toBeTruthy();
    await mapColumns(second.user, { date: 1, exercise: 2, load: 3, unit: 4, reps: 5 });
    await second.user.click(continueButton());
    expect(await screen.findByRole('heading', { level: 2, name: t('import.exTitle') })).toBeTruthy();
  });

  test('G-136 the load reading typed on the columns step is kept in the draft and is the resumed one', async () => {
    const transfer = fakeTransfer();
    const first = renderTransfer({ width: 390, transfer });
    await chooseFile(first.user, csvFile(FILE));
    await chooseFormat(first.user, FORMAT);
    await first.user.click(continueButton());
    await first.user.click(screen.getByRole('radio', { name: t('import.loadPerSide') }));
    await first.user.type(screen.getByRole('textbox', { name: t('import.barMass') }), '20');
    await first.user.type(screen.getByRole('textbox', { name: t('import.collarsMass') }), '5');
    await mapColumns(first.user, { date: 1, exercise: 2, load: 3, unit: 4, reps: 5 });
    await first.user.click(continueButton());
    await waitFor(() =>
      expect(transfer.drafts.get(CLIENT.id)?.loadReading).toEqual({ kind: 'perSide', bar: '20', collars: '5' }),
    );

    await reload();
    const second = renderTransfer({ width: 390, transfer });
    await second.user.click(await screen.findByRole('button', { name: t('import.resume.continue') }));
    await screen.findByRole('heading', { level: 2, name: t('import.exTitle') });
    await second.user.click(screen.getByRole('link', { name: t('action.back') }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.mapTitle') })).toBeTruthy();
    expect(screen.getByRole('radio', { name: t('import.loadPerSide') })).toHaveProperty('checked', true);
    expect((screen.getByRole('textbox', { name: t('import.barMass') }) as HTMLInputElement).value).toBe('20');
    expect((screen.getByRole('textbox', { name: t('import.collarsMass') }) as HTMLInputElement).value).toBe('5');
  });

  test('with columns and links chosen, resume opens the exercises step and the choices are the resumed ones', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const first = renderTransfer({ width: 390, transfer });
    await chooseFile(first.user, csvFile(FILE));
    await chooseFormat(first.user, FORMAT);
    await first.user.click(continueButton());
    await mapColumns(first.user, { date: 1, exercise: 2, load: 3, unit: 4, reps: 5 });
    await first.user.click(continueButton());
    await linkLabel(first.user, 'Genuflexiuni', t('import.exSuggested', { name: 'Genuflexiuni' }));
    await waitFor(() => expect(Object.keys(transfer.drafts.get(CLIENT.id)?.links ?? {})).toEqual(['Genuflexiuni']));

    await reload();
    const second = renderTransfer({ width: 390, transfer });
    await second.user.click(await screen.findByRole('button', { name: t('import.resume.continue') }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.exTitle') })).toBeTruthy();
    await second.user.click(continueButton());
    expect(await screen.findByRole('heading', { level: 2, name: t('import.previewTitle') })).toBeTruthy();
    expect(await screen.findByRole('button', { name: importLabel(1) })).toBeTruthy();
  });

  test('"Renunță la import" removes the draft and the offer', async () => {
    const transfer = fakeTransfer();
    const first = renderTransfer({ width: 390, transfer });
    await chooseFile(first.user, csvFile(FILE));
    await waitFor(() => expect(transfer.drafts.size).toBe(1));
    await reload();
    const second = renderTransfer({ width: 390, transfer });
    await second.user.click(await screen.findByRole('button', { name: t('import.resume.discard') }));
    expect(transfer.drafts.size).toBe(1);
    const dialog = await screen.findByRole('alertdialog', { name: t('import.resume.discard.title') });
    await second.user.click(within(dialog).getByRole('button', { name: t('import.resume.discard') }));
    expect(screen.queryByText(t('import.resume.title'))).toBeNull();
    expect(transfer.drafts.size).toBe(0);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });

  test('"Anulează importul" removes the draft', async () => {
    const transfer = fakeTransfer();
    const { user } = renderTransfer({ width: 390, transfer });
    await chooseFile(user, csvFile(FILE));
    await chooseFormat(user, FORMAT);
    await waitFor(() => expect(transfer.drafts.size).toBe(1));
    await user.click(screen.getByRole('button', { name: t('import.cancel') }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: t('import.cancel') }));
    await waitFor(() => expect(transfer.drafts.size).toBe(0));
  });

  test('a sent import takes the draft with it and no draft is written again', async () => {
    const transfer = fakeTransfer();
    transfer.seedExercise('Genuflexiuni');
    const { user } = renderTransfer({ width: 390, transfer });
    await toPreview(user, FILE, { Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }) });
    await waitFor(() => expect(transfer.drafts.size).toBe(1));
    await user.click(await screen.findByRole('button', { name: importLabel(1) }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(transfer.drafts.size).toBe(0);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(transfer.drafts.size).toBe(0);
  });

  test('sign-out removes the draft', async () => {
    const transfer = fakeTransfer();
    const identity = fakeIdentity({
      stored: { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as never },
    });
    const first = renderTransfer({ width: 390, transfer, data: { identity } });
    await chooseFile(first.user, csvFile(FILE));
    await waitFor(() => expect(transfer.drafts.size).toBe(1));
    cleanup();
    clearImportSession();
    const account = renderTransfer({ width: 390, transfer, route: '/cont', data: { identity } });
    await account.user.click(await screen.findByRole('button', { name: t('account.signOut') }));
    await screen.findByRole('heading', { level: 1, name: t('auth.title') });
    expect(transfer.drafts.size).toBe(0);
  });

  test('the result of an import resent at launch is offered on SCR-050 and shown on SCR-054', async () => {
    const summary: ImportSummary = {
      batchId: 'bbbbbbbb-0000-4000-8000-000000000001' as Uuid,
      rowCount: 4,
      importedCount: 3,
      duplicateCount: 1,
      possibleDuplicateSkippedCount: 0,
      unresolvedCount: 0,
      needsConfirmationCount: 0,
      sessionIds: ['cccccccc-0000-4000-8000-000000000001' as Uuid],
      unresolvedLabels: [],
    };
    keepSentImport(CLIENT.id, summary);
    const { user } = renderTransfer({ width: 390, transfer: fakeTransfer() });
    expect(await screen.findByText(t('import.sentResult'), { exact: false })).toBeTruthy();
    await user.click(screen.getByRole('link', { name: t('import.sentResult.see') }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(screen.getByText(t('import.doneSummary', { sets: '3', sessions: '1' }))).toBeTruthy();
  });
});

describe('G-075 import draft, device store failures', () => {
  test('a discard that fails keeps the offer and says so', async () => {
    const transfer = fakeTransfer();
    const first = renderTransfer({ width: 390, transfer });
    await chooseFile(first.user, csvFile(FILE));
    await waitFor(() => expect(transfer.drafts.size).toBe(1));
    await reload();
    transfer.discardImportDraft = async () => err({ kind: 'storage_unavailable' as const });
    const second = renderTransfer({ width: 390, transfer });
    await second.user.click(await screen.findByRole('button', { name: t('import.resume.discard') }));
    await second.user.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: t('import.resume.discard') }),
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    expect(screen.getByText(t('import.resume.title'))).toBeTruthy();
  });

  test('a draft that cannot be read shows the error with a retry', async () => {
    const transfer = fakeTransfer();
    transfer.readImportDraft = async () => err({ kind: 'storage_unavailable' as const });
    renderTransfer({ width: 390, transfer });
    expect(await screen.findByRole('button', { name: t('action.retry') })).toBeTruthy();
  });
});
