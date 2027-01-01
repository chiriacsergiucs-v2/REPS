// Renders the bare app with the in-memory transfer fake as `data.transfer` and drives the import wizard the way a person does: by labels and visible text. The zone is fixed to
// Europe/Bucharest (D-334 vectors).
import { cleanup, screen, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';
import { importHistory, pluralText, resetWizard } from '../../../apps/web/src/domains/transfer/index.ts';
import { t } from '@reps/i18n';
import { ok } from '@reps/shared/result';
import type { IanaZone } from '@reps/shared/time';
import type { FakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, expectAccessible, renderApp, type RenderAppOptions } from '../setup.tsx';

export function renderTransfer(options: RenderAppOptions & { transfer: FakeTransfer }) {
  const { transfer, ...rest } = options;
  // "Importuri anterioare" reads the backend, not `data.transfer`: no past import here, so the section stays away.
  vi.spyOn(importHistory, 'listImports').mockResolvedValue(ok([]));
  return renderApp({
    account: CLIENT,
    route: '/cont/import',
    ...rest,
    data: { ...rest.data, transfer, zone: 'Europe/Bucharest' as IanaZone },
  });
}

/** Unmounts, lets a closing dialog's history step land, then resets the wizard store. */
export async function resetTransfer(): Promise<void> {
  try {
    await expectAccessible(); // layer A before the unmount
  } finally {
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 30));
    resetWizard();
  }
}

export function setOnline(online: boolean): void {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
}

export const csvFile = (text: string, name = 'antrenamente.csv'): File => new File([text], name, { type: 'text/csv' });

export async function chooseFile(user: UserEvent, file: File): Promise<void> {
  await user.upload(await screen.findByLabelText(t('import.chooseFile')), file);
}

/** SCR-050: the three separate format choices. */
export async function chooseFormat(
  user: UserEvent,
  format: { delimiter: string; dateOrder: string; decimal: string },
): Promise<void> {
  // The file is read asynchronously after the upload, so the first group is awaited before any is queried.
  await screen.findByRole('radiogroup', { name: t('import.delimiter') });
  const group = (legend: string) => within(screen.getByRole('radiogroup', { name: legend }));
  await user.click(group(t('import.delimiter')).getByRole('radio', { name: format.delimiter }));
  await user.click(group(t('import.dateOrder')).getByRole('radio', { name: format.dateOrder }));
  await user.click(group(t('import.decimal')).getByRole('radio', { name: format.decimal }));
}

export const continueButton = () => screen.getByRole('button', { name: t('action.continue') });

/** SCR-051: date, exercise, load, unit (from a column), reps, each a 1-based column number. */
export async function mapColumns(
  user: UserEvent,
  columns: { date: number; exercise: number; load: number; unit: number; reps: number },
): Promise<void> {
  const pick = async (label: string, n: number) =>
    user.selectOptions(screen.getByRole('combobox', { name: label }), t('import.columnN', { n: String(n) }));
  await screen.findByRole('heading', { level: 2, name: t('import.mapTitle') });
  await pick(t('import.field.date'), columns.date);
  await pick(t('import.field.exercise'), columns.exercise);
  await pick(t('import.field.load'), columns.load);
  await user.click(screen.getByRole('radio', { name: t('import.unitFromColumn') }));
  await pick(t('import.field.unit'), columns.unit);
  await pick(t('import.field.reps'), columns.reps);
}

/** SCR-052: one choice per label, found inside the label's own group. */
export async function linkLabel(user: UserEvent, label: string, option: string): Promise<void> {
  const group = await screen.findByRole('group', { name: label });
  await user.click(within(group).getByRole('radio', { name: option }));
}

/** From the bare wizard to the preview (SCR-053) with semicolon, day-first and decimal comma. */
export async function toPreview(
  user: UserEvent,
  text: string,
  links: Record<string, string>,
  columns = { date: 1, exercise: 2, load: 3, unit: 4, reps: 5 },
): Promise<void> {
  await chooseFile(user, csvFile(text));
  await chooseFormat(user, {
    delimiter: t('import.delimiter.semicolon'),
    dateOrder: t('import.date.dmy'),
    decimal: t('import.decimal.comma'),
  });
  await user.click(continueButton());
  await mapColumns(user, columns);
  await user.click(continueButton());
  await screen.findByRole('heading', { level: 2, name: t('import.exTitle') });
  for (const [label, option] of Object.entries(links)) await linkLabel(user, label, option);
  await user.click(continueButton());
  await screen.findByRole('heading', { level: 2, name: t('import.previewTitle') });
}

/** "Importă {n} rânduri" in the plural form the count takes (RV3-012). */
export const importLabel = (n: number): string => pluralText(t('import.importN', { n: String(n) }), n);
