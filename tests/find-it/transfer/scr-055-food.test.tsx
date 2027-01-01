// SCR-055 food export section (Task 98, Epic 142 PF-049) at 390 and 1280 px: both dates are required and the end is not
// before the start (the button is blocked with the reason), a range with entries downloads one file, an empty range
// shows the empty message and saves no file, the scope text names the contents, offline blocks the button, and the
// workout export beside it is unchanged. T-194 and T-195 (both widths), T-157 (no notes,
// comments or workouts in the food file).
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { FoodEntry } from '@reps/domain-food';
import type { FoodExport } from '@reps/domain-transfer/model';
import { t } from '@reps/i18n';
import { tFood } from '../../../packages/i18n/src/ro-export-food.ts';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate, Instant, IanaZone } from '@reps/shared/time';
import type { SaveFile } from '../../../apps/web/src/domains/transfer/index.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { fakeTransfer, type FakeTransfer } from '../fakes/transfer.ts';
import { WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from '../strength/strength-render.tsx';
import '../modules/transfer.ts';
import '../modules/strength.ts';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

const entry = (n: number, date: string, name: string): FoodEntry => ({
  id: `aaaaaaaa-0000-4000-8000-00000000000${n}` as Uuid,
  clientId: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId,
  route: 'manual',
  foodName: name,
  labelEnergyValue: '60' as Decimal,
  energyUnit: 'kcal',
  basis: 'per_100_g',
  preparationState: null,
  portionQuantity: '150' as Decimal,
  portionMeasure: 'g',
  energyValue: '90' as Decimal,
  proteinPerBasis: null,
  fatPerBasis: null,
  carbohydratePerBasis: null,
  fibrePerBasis: null,
  sugarsPerBasis: null,
  saltPerBasis: null,
  saturatedFatPerBasis: null,
  cholesterolPerBasis: null,
  sodiumPerBasis: null,
  journalDate: date as CivilDate,
  entryZone: 'Europe/Bucharest' as IanaZone,
  copiedFrom: null,
  replacedBy: null,
  recordedAt: '2026-12-07T08:00:00.000Z' as Instant,
  updatedAt: null,
  deletedAt: null,
  revision: 1,
});

type Calls = { from: string; to: string }[];

function withFood(transfer: FakeTransfer, answer: FoodExport, calls: Calls): FakeTransfer {
  return {
    ...transfer,
    exportFood: async (from, to) => {
      calls.push({ from, to });
      return ok(answer);
    },
  };
}

async function fill(user: ReturnType<typeof renderStrength>['user'], from: string, to: string) {
  await user.type(await screen.findByLabelText(tFood('exportFood.from')), from);
  await user.type(screen.getByLabelText(tFood('exportFood.to')), to);
}

const downloadFood = () => screen.getByRole('button', { name: tFood('exportFood.download') });

describe.each(WIDTHS)('SCR-055 food export at %i px', (width) => {
  test('T-194 the section names its contents and excludes notes and workouts (T-157); both dates are required', async () => {
    const strength = fakeStrength();
    const calls: Calls = [];
    const transfer = withFood(fakeTransfer(strength), { entries: [], totals: [] }, calls);
    const { user } = renderStrength({ route: '/cont/export', width, strength, data: { transfer } });
    const section = await screen.findByRole('region', { name: tFood('exportFood.title') });
    const scope = within(section).getByText(tFood('exportFood.scope'));
    expect(scope.textContent).toMatch(/intrările tale de mâncare/);
    expect(scope.textContent).toMatch(/fără notițe, comentarii sau antrenamente/);
    expect(downloadFood().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getAllByText(tFood('exportFood.rangeRequired')).length).toBeGreaterThan(0);
    await user.type(screen.getByLabelText(tFood('exportFood.from')), '2026-12-01');
    expect(downloadFood().getAttribute('aria-disabled')).toBe('true');
    await user.click(downloadFood());
    expect(calls).toHaveLength(0);
  });

  test('T-194 an end date before the start blocks the button with the reason', async () => {
    const strength = fakeStrength();
    const calls: Calls = [];
    const transfer = withFood(fakeTransfer(strength), { entries: [], totals: [] }, calls);
    const { user } = renderStrength({ route: '/cont/export', width, strength, data: { transfer } });
    await fill(user, '2026-12-10', '2026-12-01');
    expect(downloadFood().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getAllByText(tFood('exportFood.rangeInvalid')).length).toBeGreaterThan(0);
    await user.click(downloadFood());
    expect(calls).toHaveLength(0);
    // An end equal to the start is a valid one-day range.
    await user.clear(screen.getByLabelText(tFood('exportFood.to')));
    await user.type(screen.getByLabelText(tFood('exportFood.to')), '2026-12-10');
    expect(downloadFood().getAttribute('aria-disabled')).not.toBe('true');
  });

  test('T-194 a range with entries downloads one file named reps-mancare-<date>.csv, with the entries and no notes', async () => {
    const strength = fakeStrength();
    const calls: Calls = [];
    const transfer = withFood(
      fakeTransfer(strength),
      {
        entries: [entry(1, '2026-12-05', 'Iaurt'), entry(2, '2026-12-06', 'Orez')],
        totals: [
          {
            journalDate: '2026-12-05' as CivilDate,
            energyUnit: 'kcal',
            totalUnrounded: '90' as Decimal,
            entryCount: 1,
          },
        ],
      },
      calls,
    );
    const files: Parameters<SaveFile>[0][] = [];
    const { user } = renderStrength({
      route: '/cont/export',
      width,
      strength,
      data: { transfer },
      save: (file) => files.push(file),
    });
    await fill(user, '2026-12-01', '2026-12-07');
    await user.click(downloadFood());
    await waitFor(() => expect(files).toHaveLength(1));
    expect(calls).toEqual([{ from: '2026-12-01', to: '2026-12-07' }]);
    expect(files[0]?.fileName).toBe('reps-mancare-2026-12-08.csv');
    const lines = files[0]?.text.split('\r\n').filter(Boolean) ?? [];
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain(tFood('exportFood.col.foodName'));
    expect(lines[1]).toContain('Iaurt');
    expect(lines[2]).toContain('Orez');
    expect(files[0]?.text).not.toMatch(/nota|comentariu|antrenament/i);
  });

  test('T-194 an empty range shows the empty message and saves no file', async () => {
    const strength = fakeStrength();
    const calls: Calls = [];
    const transfer = withFood(fakeTransfer(strength), { entries: [], totals: [] }, calls);
    const files: Parameters<SaveFile>[0][] = [];
    const { user } = renderStrength({
      route: '/cont/export',
      width,
      strength,
      data: { transfer },
      save: (file) => files.push(file),
    });
    await fill(user, '2026-12-01', '2026-12-07');
    await user.click(downloadFood());
    expect(await screen.findByText(tFood('exportFood.none'))).toBeTruthy();
    expect(calls).toHaveLength(1);
    expect(files).toHaveLength(0);
  });

  test('a failed read shows the typed failure message and saves no file', async () => {
    const strength = fakeStrength();
    const transfer: FakeTransfer = {
      ...fakeTransfer(strength),
      exportFood: async () => err({ kind: 'offline' }),
    };
    const files: Parameters<SaveFile>[0][] = [];
    const { user } = renderStrength({
      route: '/cont/export',
      width,
      strength,
      data: { transfer },
      save: (file) => files.push(file),
    });
    await fill(user, '2026-12-01', '2026-12-07');
    await user.click(downloadFood());
    expect((await screen.findAllByText(t('export.failed'))).length).toBeGreaterThan(0);
    expect(files).toHaveLength(0);
  });

  test('offline the food download is blocked with the connection reason and nothing is read', async () => {
    setOnline(false);
    const strength = fakeStrength();
    const calls: Calls = [];
    const transfer = withFood(
      fakeTransfer(strength),
      { entries: [entry(1, '2026-12-05', 'Iaurt')], totals: [] },
      calls,
    );
    const { user } = renderStrength({ route: '/cont/export', width, strength, data: { transfer } });
    await fill(user, '2026-12-01', '2026-12-07');
    expect(downloadFood().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getAllByText(t('export.needsOnline')).length).toBeGreaterThan(0);
    await user.click(downloadFood());
    expect(calls).toHaveLength(0);
  });

  test('the workout export beside the food section is unchanged', async () => {
    const strength = fakeStrength();
    const transfer = fakeTransfer(strength);
    const row = strength.seedExercise('Ramat cu bara');
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: row, load: '37.5', unit: 'kg', reps: 8 }] });
    const files: Parameters<SaveFile>[0][] = [];
    const { user } = renderStrength({
      route: '/cont/export',
      width,
      strength,
      data: { transfer },
      save: (file) => files.push(file),
    });
    expect(await screen.findByText(t('export.scope'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('export.download') }));
    await waitFor(() => expect(files).toHaveLength(1));
    expect(files[0]?.fileName).toBe('reps-antrenamente-2026-12-08.csv');
    expect(transfer.exportCalls).toBe(1);
  });
});
