// Task 715 part C (D-729 catch-up for Tasks 708 and 745): the macro totals, nutrient totals and target progress of the food day. The food data port is a fake whose methods answer
// "offline" unless a test supplies them; the sections below the day (macros, targets, water, fasting) then stay quiet.
import { t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { screen, waitFor } from '@testing-library/react-native';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
jest.mock('expo-router', () => {
  const router = {
    push: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  };
  return { router, useRouter: () => router };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
    discardImportDraft: jest.fn(async () => undefined),
    discardSentImport: jest.fn(async () => undefined),
  },
  clearImportSession: jest.fn(),
}));
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
const mockFood: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
// Every method of the port exists and answers offline until a test replaces it.
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodData: new Proxy({}, { get: (_target, name: string) => (mockFood[name] ??= jest.fn(mockOffline)) }),
}));

import { MacroTotals, NutrientTotals, TargetProgress, withoutText } from '../../src/features/food/DaySections.tsx';
import { ACCOUNT_ID } from './harness.tsx';

const DAY = '2026-12-10' as CivilDate;
const kcalTotals = { journalDate: DAY, lines: [{ unit: 'kcal', totalUnrounded: '500', entryCount: 2 }] } as never;
const kjTotals = { journalDate: DAY, lines: [{ unit: 'kJ', totalUnrounded: '2000', entryCount: 2 }] } as never;
const macroLine = (macro: string, total: string, withValue: number, without = 0) => ({
  macro,
  total,
  entriesWithValue: withValue,
  entriesWithout: without,
});
const identity = () => fakeIdentity({ restoreSession: async () => ok(session) });
const baseProps = { date: DAY, accountId: ACCOUNT_ID, reloadKey: 0 };

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockFood)) mockFood[key]?.mockImplementation(mockOffline);
  mockOnline = true;
});

describe('MacroTotals', () => {
  it('shows each macro with its share of the macro energy', async () => {
    mockFood.getDayMacros = jest.fn(async () =>
      ok({
        journalDate: DAY,
        lines: [macroLine('carbohydrate', '100', 2), macroLine('protein', '50', 2), macroLine('fat', '20', 2)],
      }),
    );
    await renderInSession(<MacroTotals {...baseProps} totals={kcalTotals} />, identity());
    expect(await screen.findByText(t('food.day.macros.carbohydrate', { amount: '100' }))).toBeTruthy();
    expect(screen.getByText(t('food.day.macros.protein', { amount: '50' }))).toBeTruthy();
    expect(screen.getAllByText(/din energia macronutrienților/).length).toBe(3);
  });
  it('says a macro no entry carries is unknown, never zero', async () => {
    mockFood.getDayMacros = jest.fn(async () =>
      ok({ journalDate: DAY, lines: [macroLine('carbohydrate', '0', 0, 2), macroLine('protein', '50', 1, 1)] }),
    );
    await renderInSession(<MacroTotals {...baseProps} totals={kcalTotals} />, identity());
    expect(await screen.findByText(t('food.day.macros.unknown', { macro: t('nutrient.carbs') }))).toBeTruthy();
    expect(screen.getByText(t('food.day.macros.incomplete', { without: withoutText(1) }))).toBeTruthy();
  });
  it('shows no percentages for a day with kJ entries and says why', async () => {
    mockFood.getDayMacros = jest.fn(async () => ok({ journalDate: DAY, lines: [macroLine('protein', '50', 2)] }));
    await renderInSession(<MacroTotals {...baseProps} totals={kjTotals} />, identity());
    expect(await screen.findByText(t('food.day.breakdown.kj'))).toBeTruthy();
    expect(screen.queryByText(/din energia macronutrienților/)).toBeNull();
  });
  it('says the percentages cover only entries with values when some entry lacks a macro', async () => {
    mockFood.getDayMacros = jest.fn(async () =>
      ok({ journalDate: DAY, lines: [macroLine('protein', '50', 1, 1), macroLine('fat', '20', 2)] }),
    );
    await renderInSession(<MacroTotals {...baseProps} totals={kcalTotals} />, identity());
    expect(await screen.findByText(t('food.day.breakdown.partial'))).toBeTruthy();
  });
  it('renders nothing for a day with no macro lines or an unreadable day', async () => {
    mockFood.getDayMacros = jest.fn(async () => ok({ journalDate: DAY, lines: [] }));
    const view = await renderInSession(<MacroTotals {...baseProps} totals={kcalTotals} />, identity());
    await waitFor(() => expect(mockFood.getDayMacros).toHaveBeenCalled());
    expect(screen.queryByText(t('food.day.macros.section'))).toBeNull();
    await view.unmount();
    mockFood.getDayMacros = jest.fn(async () => err({ kind: 'offline' }));
    await renderInSession(<MacroTotals {...baseProps} totals={kcalTotals} />, identity());
    await waitFor(() => expect(mockFood.getDayMacros).toHaveBeenCalled());
    expect(screen.queryByText(t('food.day.macros.section'))).toBeNull();
  });
});

describe('NutrientTotals', () => {
  const line = (nutrient: string, total: string, withValue: number, without = 0) => ({
    nutrient,
    total,
    entriesWithValue: withValue,
    entriesWithout: without,
  });
  it('shows the total of the entered values with the entries that have none', async () => {
    mockFood.getDayNutrients = jest.fn(async () =>
      ok({ journalDate: DAY, lines: [line('fibre', '12', 2, 1), line('sugars', '0', 0, 3)] }),
    );
    await renderInSession(<NutrientTotals {...baseProps} />, identity());
    expect(await screen.findByText(/Fibre.*12/)).toBeTruthy();
    expect(screen.getByText(withoutText(1))).toBeTruthy();
    expect(screen.queryByText(/Zaharuri/)).toBeNull();
  });
  it('renders nothing when no entry carries a nutrient', async () => {
    mockFood.getDayNutrients = jest.fn(async () => ok({ journalDate: DAY, lines: [line('fibre', '0', 0, 2)] }));
    await renderInSession(<NutrientTotals {...baseProps} />, identity());
    await waitFor(() => expect(mockFood.getDayNutrients).toHaveBeenCalled());
    expect(screen.queryByText(t('food.nutrient.section'))).toBeNull();
  });
  it('reads again when the reload key changes', async () => {
    mockFood.getDayNutrients = jest.fn(async () => ok({ journalDate: DAY, lines: [] }));
    const view = await renderInSession(<NutrientTotals {...baseProps} />, identity());
    await waitFor(() => expect(mockFood.getDayNutrients).toHaveBeenCalledTimes(1));
    await view.rerender(<NutrientTotals {...baseProps} reloadKey={1} />);
    await waitFor(() => expect((mockFood.getDayNutrients as jest.Mock).mock.calls.length).toBeGreaterThan(1));
  });
});

describe('TargetProgress', () => {
  const target = (nutrient: string, amount: string, unit: string, over: Record<string, unknown> = {}) => ({
    id: `t-${nutrient}`,
    nutrient,
    amount,
    unit,
    weekday: null,
    effectiveFrom: '2020-01-01',
    revision: 1,
    ...over,
  });
  it('shows the logged amount against the target, with water from the water total', async () => {
    mockFood.getNutrientTargets = jest.fn(async () => ok([target('fibre', '30', 'g'), target('water', '2000', 'ml')]));
    mockFood.getDayNutrients = jest.fn(async () =>
      ok({ journalDate: DAY, lines: [{ nutrient: 'fibre', total: '12', entriesWithValue: 1, entriesWithout: 0 }] }),
    );
    mockFood.getWaterDay = jest.fn(async () => ok({ entries: [], totalMl: 750 }));
    await renderInSession(<TargetProgress {...baseProps} />, identity());
    expect(await screen.findByText(/Fibre.*12.*30/)).toBeTruthy();
    expect(screen.getByText(/Apă.*750.*2/)).toBeTruthy();
  });
  it('says "not entered" for a nutrient with no logged value, never zero against its target', async () => {
    mockFood.getNutrientTargets = jest.fn(async () => ok([target('fibre', '30', 'g')]));
    mockFood.getDayNutrients = jest.fn(async () => ok({ journalDate: DAY, lines: [] }));
    mockFood.getWaterDay = jest.fn(async () => ok({ entries: [], totalMl: 0 }));
    await renderInSession(<TargetProgress {...baseProps} />, identity());
    expect(await screen.findByText(/Fibre: nu este introdus · țintă 30/)).toBeTruthy();
  });
  it('renders nothing when no target applies to the day', async () => {
    mockFood.getNutrientTargets = jest.fn(async () =>
      ok([target('fibre', '30', 'g', { effectiveFrom: '2030-01-01' })]),
    );
    mockFood.getDayNutrients = jest.fn(async () => ok({ journalDate: DAY, lines: [] }));
    mockFood.getWaterDay = jest.fn(async () => ok({ entries: [], totalMl: 0 }));
    await renderInSession(<TargetProgress {...baseProps} />, identity());
    await waitFor(() => expect(mockFood.getNutrientTargets).toHaveBeenCalled());
    expect(screen.queryByText(t('food.targets.title'))).toBeNull();
  });
  it('says so when the targets cannot be read', async () => {
    await renderInSession(<TargetProgress {...baseProps} />, identity());
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('action.retry') })).toBeTruthy();
  });
});

describe('withoutText', () => {
  it('uses the singular for one entry and the count otherwise', () => {
    expect(withoutText(1)).toBe(t('food.nutrient.withoutOne'));
    expect(withoutText(3)).toBe(t('food.nutrient.withoutMany', { n: '3' }));
  });
});
