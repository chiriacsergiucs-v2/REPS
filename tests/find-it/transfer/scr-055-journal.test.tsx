// SCR-055 whole-journal export section (Task 908) at 390 and 1280 px: one JSON file, the empty journal, the failed read,
// the offline block and the browser download's type. Then Task 906: without health consent the screen reads no session
// first, so the exports are offered and download (ADR-044).
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { FoodEntry } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tJournal } from '@reps/i18n/export-journal';
import { err, ok } from '@reps/shared/result';
import { tFood } from '../../../packages/i18n/src/ro-export-food.ts';
import type { SaveFile } from '../../../apps/web/src/domains/transfer/index.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from '../strength/strength-render.tsx';
import '../modules/transfer.ts';
import '../modules/strength.ts';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
  vi.restoreAllMocks();
});

const ROWS = { tables: { food_entries: [{ energy_value: '90.50' }] } };

const section = () => screen.findByRole('region', { name: tJournal('exportJournal.title') });
const downloadJournal = async () =>
  within(await section()).getByRole('button', { name: tJournal('exportJournal.download') });

function open(width: (typeof WIDTHS)[number], answer = ok(ROWS) as Awaited<ReturnType<Exporter>>) {
  const strength = fakeStrength();
  const transfer = fakeTransfer(strength);
  const exportJournal = vi.fn<Exporter>(async () => answer);
  transfer.exportJournal = exportJournal;
  const files: Parameters<SaveFile>[0][] = [];
  const view = renderStrength({
    route: '/cont/export',
    width,
    strength,
    data: { transfer },
    save: (file) => files.push(file),
  });
  return { ...view, exportJournal, files };
}
type Exporter = ReturnType<typeof fakeTransfer>['exportJournal'];

describe.each(WIDTHS)('SCR-055 journal export at %i px', (width) => {
  test('the scope is stated and one press saves one dated JSON file holding the rows', async () => {
    const { user, files } = open(width);
    expect(within(await section()).getByText(tJournal('exportJournal.scope'))).toBeTruthy();
    await user.click(await downloadJournal());
    await waitFor(() => expect(files).toHaveLength(1));
    expect(files[0]?.fileName).toBe('reps-jurnal-2026-12-08.json');
    expect(JSON.parse(files[0]?.text ?? '')).toEqual(ROWS);
  });

  test('an empty journal shows its message and saves no file', async () => {
    const { user, files } = open(width, ok({ tables: { food_entries: [] } }));
    await user.click(await downloadJournal());
    expect(await screen.findByText(tJournal('exportJournal.none'))).toBeTruthy();
    expect(files).toHaveLength(0);
  });

  test('a failed read shows the error and saves no file', async () => {
    const { user, files } = open(width, err({ kind: 'offline' }));
    await user.click(await downloadJournal());
    expect((await screen.findByRole('alert')).textContent).toBe(t('export.failed'));
    expect(files).toHaveLength(0);
  });

  test('offline the button is blocked with the reason and nothing is read', async () => {
    setOnline(false);
    const { user, exportJournal } = open(width);
    const button = await downloadJournal();
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(within(await section()).getByText(t('export.needsOnline'))).toBeTruthy();
    await user.click(button);
    expect(exportJournal).not.toHaveBeenCalled();
  });

  test('in the browser the download is a .json file typed application/json', async () => {
    const blobs: Blob[] = [];
    const names: string[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return 'blob:journal';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
    });
    const strength = fakeStrength();
    const transfer = fakeTransfer(strength);
    transfer.exportJournal = async () => ok(ROWS);
    const { user } = renderStrength({ route: '/cont/export', width, strength, data: { transfer } });
    await user.click(await downloadJournal());
    await waitFor(() => expect(names).toEqual(['reps-jurnal-2026-12-08.json']));
    expect(blobs[0]?.type).toBe('application/json');
  });
});

describe.each(WIDTHS)('SCR-055 without health consent at %i px', (width) => {
  test('the workout and food exports are offered and download although the journal reads answer empty', async () => {
    // As the server does without consent (Task 906): own-data reads answer nothing, the exports still answer the rows.
    const screenReads = fakeStrength();
    const stored = fakeStrength();
    const row = stored.seedExercise('Ramat cu bara');
    stored.seedSession({ date: '2026-12-07', sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }] });
    const transfer = fakeTransfer(stored);
    transfer.exportFood = async () =>
      ok({ entries: [{ journalDate: '2026-12-07', energyUnit: 'kcal' } as unknown as FoodEntry], totals: [] });
    const files: Parameters<SaveFile>[0][] = [];
    const { user } = renderStrength({
      route: '/cont/export',
      width,
      strength: screenReads,
      data: { transfer, identity: fakeIdentity({ consent: 'none' }) },
      save: (file) => files.push(file),
    });
    await user.click(await screen.findByRole('button', { name: t('export.download') }));
    await waitFor(() => expect(files).toHaveLength(1));
    await user.type(await screen.findByLabelText(tFood('exportFood.from')), '2026-12-01');
    await user.type(screen.getByLabelText(tFood('exportFood.to')), '2026-12-08');
    await user.click(screen.getByRole('button', { name: tFood('exportFood.download') }));
    await waitFor(() => expect(files).toHaveLength(2));
    expect(files[0]?.text).toContain('Ramat cu bara');
    expect(files[1]?.fileName).toMatch(/\.csv$/);
    expect(window.location.pathname).toMatch(/\/cont\/export$/);
  });
});
