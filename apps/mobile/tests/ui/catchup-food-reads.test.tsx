// D-729 catch-up, food failed reads (Audit L-21, L-22, L-63, L-65: the error and Retry, never "empty" or "missing") and the
// three value rules of Audit L-23, L-61 and L-64.
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { DAY, ENTRY_ID, deferred, foodDay, foodEntry, ports, resetFakes, state } from './catchup-food-mocks.ts';
import { pickDate } from './date-picker.ts';

// The weekly budget section reads on its own and has its own retry; left out of the goals cases.
jest.mock('../../src/features/food/BudgetSection.tsx', () => ({ BudgetSection: () => null }));
jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-food-mocks.ts');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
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
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);
jest.mock('../../src/features/journal-context.ts', () => {
  const actual = jest.requireActual('../../src/features/journal-context.ts');
  const { state } = jest.requireActual('./catchup-food-mocks.ts');
  return {
    ...actual,
    useJournalContext: () => {
      const context = actual.useJournalContext();
      return { ...context, zone: state.zone ?? context.zone };
    },
  };
});
const mockStrengthReads = { getDailySeries: jest.fn(), getWeekSummary: jest.fn() };
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthSeriesReads: { getDailySeries: () => mockStrengthReads.getDailySeries() },
  strengthWeekReads: { getWeekSummary: () => mockStrengthReads.getWeekSummary() },
}));

import { FoodEntryDetailScreen as EntryDetailScreen } from '../../src/features/food/EntryDetailScreen.tsx';
import { RepeatEntryScreen } from '../../src/features/food/RepeatEntryScreen.tsx';
import { FoodEntryScreen } from '../../src/features/food/EntryScreen.tsx';
import { FastingSection } from '../../src/features/food/FastingSection.tsx';
import { GoalsScreen } from '../../src/features/food/GoalsScreen.tsx';
import { PersonalFoodsScreen } from '../../src/features/food/PersonalFoodsScreen.tsx';
import { SavedMealScreen } from '../../src/features/food/SavedMealScreen.tsx';
import { TargetsSection } from '../../src/features/food/TargetsSection.tsx';
import { HistoryScreen } from '../../src/features/overview/HistoryScreen.tsx';
import { WeeklyScreen } from '../../src/features/overview/WeeklyScreen.tsx';

const food = ports.foodData;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const failed = () => err({ kind: 'invalid' });
/** Fails once, then answers. */
const flaky = (value: unknown) => jest.fn().mockResolvedValueOnce(failed()).mockResolvedValue(ok(value));
const retry = async () => fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
const personalFood = { id: 'p1', name: 'Fulgi', basis: 'per_100_g', energyUnit: 'kcal', energyValue: '370' };

beforeEach(() => {
  resetFakes();
  food.getGoals = jest.fn(async () => ok([]));
  food.getNutrientTargets = jest.fn(async () => ok([]));
  food.getFoodEntry = jest.fn(async () => ok(foodEntry()));
  food.getFoodDay = jest.fn(async () => ok(foodDay()));
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok([]));
  ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () => ok([personalFood]));
  ports.foodServings.listServings = jest.fn(async () => ok([]));
  ports.foodSavedMeals.listSavedMeals = jest.fn(async () => ok([]));
});

describe('failed food reads show the error and Retry', () => {
  it('servings: never "no servings"', async () => {
    ports.foodServings.listServings = flaky([]);
    await open(<PersonalFoodsScreen />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(t('food.serving.empty'))).toBeNull();
    await retry();
    // The servings sit under the food's row.
    await fireEvent.press(await screen.findByRole('button', { name: /^Fulgi, / }));
    expect(await screen.findByText(t('food.serving.empty'))).toBeTruthy();
  });
  it('entry detail: never "missing"', async () => {
    food.getFoodEntry = flaky(foodEntry());
    await open(<EntryDetailScreen entryId={ENTRY_ID as never} />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(t('food.detail.missing'))).toBeNull();
    await retry();
    expect(await screen.findByText('Iaurt')).toBeTruthy();
  });
  it('repeat source: never "missing"', async () => {
    food.getFoodEntry = flaky(foodEntry());
    await open(<RepeatEntryScreen entryId={ENTRY_ID as never} />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(t('food.detail.missing'))).toBeNull();
    await retry();
    expect(await screen.findByText('Iaurt')).toBeTruthy();
  });
  it.each(['edit', 'copy', 'replace'] as const)('entry form %s source: never "missing"', async (kind) => {
    food.getFoodEntry = flaky(foodEntry());
    await open(<FoodEntryScreen mode="label" date={null} source={{ kind, id: ENTRY_ID as never }} />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(t('food.detail.missing'))).toBeNull();
    // Nothing can be saved without the source: it would become a new entry.
    const save = screen.getByRole('button', { name: t(kind === 'edit' ? 'action.saveChanges' : 'food.form.save') });
    expect(save.props.accessibilityState?.disabled).toBe(true);
    await retry();
    // A replacement form starts empty: the read shows as the line naming the replaced entry.
    const read =
      kind === 'replace'
        ? screen.findByText(t('food.form.replaces', { date: '' }).replace(/\.$/, ''), { exact: false })
        : screen.findByDisplayValue('Iaurt');
    expect(await read).toBeTruthy();
    expect(screen.queryByText(t('error.generic'))).toBeNull();
  });
  it('saved-meal day: never an empty day', async () => {
    food.getFoodDay = flaky(foodDay());
    await open(<SavedMealScreen date={DAY as never} />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(t('food.day.empty'))).toBeNull();
    await retry();
    expect(await screen.findByRole('checkbox', { name: /Iaurt/ })).toBeTruthy();
  });
  it('goals: never "no goal yet"', async () => {
    food.getGoals = flaky([]);
    await open(<GoalsScreen />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(t('food.goals.none'))).toBeNull();
    await retry();
    expect(await screen.findByText(t('food.goals.none'))).toBeTruthy();
  });
  it('targets: never "no targets yet"', async () => {
    food.getNutrientTargets = flaky([]);
    await open(<TargetsSection accountId={ACCOUNT_ID} />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(t('food.targets.empty'))).toBeNull();
    await retry();
    expect(await screen.findByText(t('food.targets.empty'))).toBeTruthy();
  });
  it('fasts: never "no fasts" and no start button', async () => {
    food.getFasts = flaky([]);
    await open(<FastingSection accountId={ACCOUNT_ID} />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(t('food.fasting.empty'))).toBeNull();
    expect(screen.queryByRole('button', { name: t('food.fasting.start') })).toBeNull();
    await retry();
    expect(await screen.findByText(t('food.fasting.empty'))).toBeTruthy();
  });
});

describe('failed history and week reads (Audit L-75)', () => {
  const noWorkouts = { weekStart: '2026-12-07', sessionCount: 0, setCount: 0, repCount: 0 };
  beforeEach(() => {
    mockStrengthReads.getDailySeries.mockReset().mockResolvedValue(ok([]));
    mockStrengthReads.getWeekSummary.mockReset().mockResolvedValue(ok(noWorkouts));
    ports.foodSeriesReads.getDailySeries = jest.fn(async () => ok([]));
    ports.foodWeekReads.getWeekTotals = jest.fn(async () => ok({ weekStart: '2026-12-07', lines: [] }));
  });

  it('history food part: never "no food", and Retry reads again', async () => {
    ports.foodSeriesReads.getDailySeries = flaky([]);
    await open(<HistoryScreen />);
    expect(await screen.findByText(t('charts.loadFailed'))).toBeTruthy();
    expect(screen.queryByText(t('charts.food.empty'))).toBeNull();
    await retry();
    expect(await screen.findByText(t('charts.food.empty'))).toBeTruthy();
  });
  it('history: a cut read says the list is too long', async () => {
    ports.foodSeriesReads.getDailySeries = jest.fn(async () => err({ kind: 'truncated' }));
    await open(<HistoryScreen />);
    expect(await screen.findByText(t('state.truncatedPeriod'))).toBeTruthy();
  });
  it('week food part: never an empty week, and Retry reads again', async () => {
    ports.foodWeekReads.getWeekTotals = flaky({ weekStart: '2026-12-07', lines: [] });
    await open(<WeeklyScreen />);
    expect(await screen.findByText(t('weekly.loadFailed'))).toBeTruthy();
    expect(screen.queryByText(t('weekly.empty'))).toBeNull();
    expect(screen.queryByText(t('weekly.food.empty'))).toBeNull();
    await retry();
    expect(await screen.findByText(t('weekly.empty'))).toBeTruthy();
  });
  it('week strength part: never an empty week, and Retry reads again', async () => {
    mockStrengthReads.getWeekSummary.mockResolvedValueOnce(failed());
    await open(<WeeklyScreen />);
    expect(await screen.findByText(t('weekly.loadFailed'))).toBeTruthy();
    expect(screen.queryByText(t('weekly.strength.empty'))).toBeNull();
    await retry();
    expect(await screen.findByText(t('weekly.empty'))).toBeTruthy();
  });
});

describe('energy-only conflict (Audit L-23)', () => {
  it('shows the typed energy value and unit as "mine"', async () => {
    const energyOnly = foodEntry({
      route: 'energy_only',
      basis: 'whole_portion',
      labelEnergyValue: '300',
      energyValue: '300',
      portionQuantity: null,
      portionMeasure: null,
      preparationState: null,
    });
    food.getFoodEntry = jest.fn(async () => ok(energyOnly));
    food.reviseFoodEntry = jest.fn(async () =>
      err({ kind: 'stale_revision', current: { ...(energyOnly as object), revision: 5 } }),
    );
    await open(<FoodEntryScreen mode="label" date={null} source={{ kind: 'edit', id: ENTRY_ID as never }} />);
    await fireEvent.changeText(await screen.findByDisplayValue('300'), '450');
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    expect(await screen.findByText(`${t('conflict.mine')}: 450 ${t('food.unit.kcal')}`)).toBeTruthy();
  });
});

describe('untouched fast times (Audit L-61)', () => {
  // 03:30 happens twice in Bucharest on 2026-10-25; this is the second one, with seconds.
  const fast = {
    id: 'f1',
    revision: 1,
    startedAt: '2026-10-25T01:30:42.000Z',
    endedAt: '2026-10-25T09:05:17.000Z',
  };
  it('sends the stored instants for the fields nobody changed', async () => {
    state.zone = 'Europe/Bucharest';
    food.getFasts = jest.fn(async () => ok([fast]));
    food.reviseFast = jest.fn(async () => ok(fast));
    await open(<FastingSection accountId={ACCOUNT_ID} />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('food.fasting.edit')}`) }));
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() => expect(food.reviseFast).toHaveBeenCalled());
    expect(food.reviseFast?.mock.calls[0]?.[0]).toEqual({
      fastId: 'f1',
      baseRevision: 1,
      startedAt: fast.startedAt,
      endedAt: fast.endedAt,
    });
  });
  it('keeps the start instant when only the end is changed', async () => {
    state.zone = 'Europe/Bucharest';
    food.getFasts = jest.fn(async () => ok([fast]));
    food.reviseFast = jest.fn(async () => ok(fast));
    await open(<FastingSection accountId={ACCOUNT_ID} />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('food.fasting.edit')}`) }));
    await pickDate(t('food.fasting.endedAt'), '2026-10-25T12:00');
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() => expect(food.reviseFast).toHaveBeenCalled());
    expect(food.reviseFast?.mock.calls[0]?.[0]).toMatchObject({
      startedAt: fast.startedAt,
      endedAt: '2026-10-25T10:00:00.000Z',
    });
  });
});

it('holds the back gesture only once a fast time was changed (B009)', async () => {
  state.zone = 'Europe/Bucharest';
  food.getFasts = jest.fn(async () =>
    ok([{ id: 'f1', revision: 1, startedAt: '2026-10-25T01:30:42.000Z', endedAt: '2026-10-25T09:05:17.000Z' }]),
  );
  await open(<FastingSection accountId={ACCOUNT_ID} />);
  await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('food.fasting.edit')}`) }));
  expect(state.guard?.active).toBe(false);
  await pickDate(t('food.fasting.endedAt'), '2026-10-25T12:00');
  expect(state.guard?.active).toBe(true);
});

describe('late saved-meal day read (Audit L-64)', () => {
  it('shows no total of another date when the date changed while the day was read', async () => {
    const meal = { id: 'm1', name: 'Gustare', lines: [] };
    ports.foodSavedMeals.listSavedMeals = jest.fn(async () => ok([meal]));
    ports.foodSavedMeals.logSavedMeal = jest.fn(async () => ok({ entries: [] }));
    await open(<SavedMealScreen date={DAY as never} />);
    const log = await screen.findByRole('button', { name: t('food.savedMeal.log', { name: 'Gustare' }) });
    // The save section already read its day; the next read is the one after logging.
    const late = deferred<unknown>();
    food.getFoodDay?.mockImplementationOnce(() => late.promise);
    await fireEvent.press(log);
    expect(await screen.findByText(t('food.savedMeal.logged', { name: 'Gustare' }))).toBeTruthy();
    await pickDate(t('food.savedMeal.logTo'), '2026-12-11');
    late.resolve(ok(foodDay([foodEntry()], '987')));
    await waitFor(() => expect(food.getFoodDay).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(/987/)).toBeNull();
  });
});
