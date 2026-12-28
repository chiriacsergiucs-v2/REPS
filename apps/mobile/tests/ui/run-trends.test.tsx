// Trends (F-125), the weekly budget section (F-107), the meal-idea filters and the manual code of a personal food
// (F-028, closed in the build; opened here). Loading, failed read with Retry, and each write with one operation id.
import { TODAY, mockPorts, opId, open, press, retry } from './run-mocks.ts';
import { t } from '@reps/i18n';
import { BASIS_KEY } from '@reps/i18n/food-keys';
import { tTrends } from '@reps/i18n/trends';
import { addDays } from '@reps/shared/time';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { BudgetSection } from '../../src/features/food/BudgetSection.tsx';
import { MealIdeasScreen } from '../../src/features/food/MealIdeasScreen.tsx';
import { PersonalFoodsScreen } from '../../src/features/food/PersonalFoodsScreen.tsx';
import { TrendsScreen } from '../../src/features/food/TrendsScreen.tsx';
import { deferred, ports } from './catchup-food-mocks.ts';
import { ACCOUNT_ID, err, ok } from './harness.tsx';

jest.mock('../../src/features/feature-constants.ts', () => ({
  ...jest.requireActual('../../src/features/feature-constants.ts'),
  FEATURE_F_028: true,
}));

const unconfirmedThen = (value: unknown) =>
  jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
    .mockResolvedValue(ok(value));

describe('trends', () => {
  const series = [6, 5, 4, 3, 2, 1, 0].map((back) => ({
    totals: { journalDate: addDays(TODAY, -back), lines: [{ unit: 'kcal', totalUnrounded: '2000', entryCount: 2 }] },
    macros: { lines: [{ macro: 'protein', total: '100', entriesWithValue: 2, entriesWithout: 0 }] },
  }));
  it('shows the loading line', async () => {
    ports.foodSeriesReads.getDailySeries = jest.fn(() => deferred<never>().promise);
    await open(<TrendsScreen />);
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
  it('shows the error with Retry, then both cards and their tables, and reads another range', async () => {
    ports.foodSeriesReads.getDailySeries = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'transport' }))
      .mockResolvedValue(ok(series));
    await open(<TrendsScreen />);
    await retry();
    expect(await screen.findByText(tTrends('food.trends.protein'))).toBeTruthy();
    // Task 929: the ends and the range of the day totals are written under each chart.
    expect(screen.getAllByText(/Maxim: 2\.?000/).length).toBeGreaterThan(0);
    for (const title of [tTrends('food.trends.energy'), tTrends('food.trends.protein')]) {
      const toggle = () => screen.getByRole('button', { name: `${t('chart.showTable')}: ${title}` });
      expect(toggle()).toBeCollapsed();
      await fireEvent.press(toggle());
      expect(toggle()).toBeExpanded();
    }
    await fireEvent.press(screen.getByText(t('charts.range.7')));
    await waitFor(() =>
      expect(ports.foodSeriesReads.getDailySeries).toHaveBeenLastCalledWith(addDays(TODAY, -6), TODAY),
    );
  });
  it('a long table shows the newest thirty days and the rest on request', async () => {
    const long = Array.from({ length: 40 }, (_, i) => ({
      totals: { journalDate: addDays(TODAY, i - 39), lines: [{ unit: 'kcal', totalUnrounded: '2000', entryCount: 1 }] },
      macros: { lines: [] },
    }));
    ports.foodSeriesReads.getDailySeries = jest.fn(async () => ok(long));
    await open(<TrendsScreen />);
    const title = tTrends('food.trends.energy');
    await fireEvent.press(await screen.findByRole('button', { name: `${t('chart.showTable')}: ${title}` }));
    const rows = () => screen.queryAllByText(tTrends('food.trends.totalOf', { unit: 'kcal' }), { exact: false }).length;
    expect(rows()).toBe(30);
    await fireEvent.press(screen.getByRole('button', { name: `${t('workouts.loadMore')}: ${title}` }));
    expect(rows()).toBe(40);
  });
  it('says there is nothing to draw with no entries', async () => {
    ports.foodSeriesReads.getDailySeries = jest.fn(async () => ok([]));
    await open(<TrendsScreen />);
    expect(await screen.findByText(t('charts.food.empty'))).toBeTruthy();
  });
});

describe('weekly budget section', () => {
  const progress = (today: string) => ({ weekStart: today, budget: null, subtotals: [] });
  const section = () => open(<BudgetSection accountId={ACCOUNT_ID} onDirty={jest.fn()} />);
  it('shows the loading line, without hiding the field', async () => {
    mockPorts.foodBudget.getWeekProgress = jest.fn(() => deferred().promise);
    await section();
    expect(await screen.findByLabelText(t('food.budget.input'))).toBeTruthy();
    expect(screen.queryByText(t('food.budget.none'))).toBeNull();
  });
  it('shows the failed read with Retry, never "no budget"', async () => {
    mockPorts.foodBudget.getWeekProgress = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'transport' }))
      .mockImplementation(async (week: string) => ok(progress(week)));
    await section();
    expect(await screen.findByText(t('food.budget.loadFailed'))).toBeTruthy();
    expect(screen.queryByText(t('food.budget.none'))).toBeNull();
    await retry();
    expect(await screen.findByText(t('food.budget.none'))).toBeTruthy();
  });
  it('saves the budget once: a second Save after no answer resends the same id', async () => {
    mockPorts.foodBudget.getWeekProgress = jest.fn(async (week: string) => ok(progress(week)));
    mockPorts.foodBudget.setWeeklyBudget = unconfirmedThen({});
    await section();
    await fireEvent.changeText(await screen.findByLabelText(t('food.budget.input')), '14000');
    await press(t('food.budget.save'));
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await press(t('food.budget.save'));
    expect(await screen.findByText(t('food.budget.saved'))).toBeTruthy();
    const send = mockPorts.foodBudget.setWeeklyBudget;
    expect(opId(send, 1)).toBe(opId(send, 0));
    expect(send.mock.calls[1]?.[0]).toEqual(send.mock.calls[0]?.[0]);
  });
});

describe('meal idea filters', () => {
  const goal = {
    setBy: 'client',
    effectiveFrom: '2026-01-01',
    energy: { value: '2000', unit: 'kcal' },
    proteinG: null,
    fatG: null,
    carbohydrateG: null,
  };
  function reads() {
    ports.foodData.getGoals = jest.fn(async () => ok([goal]));
    ports.mealIdeasReads.getMealIdeas = jest.fn(async () =>
      ok({ kind: 'none', remaining: '2000', energyUnit: 'kcal' }),
    );
  }
  it('asks again only on Apply, with the filters, and refuses a part of a minute', async () => {
    reads();
    await open(<MealIdeasScreen date={null} />);
    const minutes = () => screen.getByLabelText(t('food.ideas.filter.cookMinutes'));
    await screen.findByText(t('food.ideas.remainingTitle'));
    await fireEvent.changeText(minutes(), '2,5');
    await press(t('food.ideas.filter.apply'));
    expect(screen.getByText(t('food.ideas.invalid.maxCookMinutes'))).toBeTruthy();
    expect(ports.mealIdeasReads.getMealIdeas).toHaveBeenCalledTimes(1);
    await fireEvent.changeText(minutes(), '20');
    await fireEvent.press(screen.getByRole('radio', { name: t('food.ideas.cost.cheap') }));
    await press(t('food.ideas.filter.apply'));
    expect(await screen.findByText(t('food.ideas.emptyFiltered'))).toBeTruthy();
    expect(ports.mealIdeasReads.getMealIdeas).toHaveBeenLastCalledWith(
      expect.objectContaining({ maxCookMinutes: 20, maxCostLevel: 'cheap' }),
    );
  });
  it('shows the failed goals read with Retry', async () => {
    reads();
    ports.foodData.getGoals = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'transport' }))
      .mockResolvedValue(ok([goal]));
    await open(<MealIdeasScreen date={null} />);
    await retry();
    expect(await screen.findByText(t('food.ideas.remainingTitle'))).toBeTruthy();
  });
});

describe('personal food code', () => {
  it('sends the code, keeps one id across a retry and names a duplicate code', async () => {
    ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () => ok([]));
    ports.foodServings.listServings = jest.fn(async () => ok([]));
    ports.foodPersonalFoods.savePersonalFood = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(err({ kind: 'invalid', field: 'code', code: 'duplicate' }));
    await open(<PersonalFoodsScreen />);
    await fireEvent.changeText(await screen.findByLabelText(t('food.personal.name')), 'Iaurt');
    await fireEvent.press(screen.getByRole('radio', { name: t(BASIS_KEY.per_100_g) }));
    await fireEvent.changeText(screen.getByLabelText(t('food.personal.energyValue')), '60');
    await fireEvent.changeText(screen.getByLabelText(t('food.personal.code')), '12345670');
    await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await press(t('food.personal.save'));
    await retry();
    expect(await screen.findByText(t('food.personal.code.duplicate'))).toBeTruthy();
    const send = ports.foodPersonalFoods.savePersonalFood;
    expect(opId(send, 1)).toBe(opId(send, 0));
    expect(send?.mock.calls[0]?.[0]).toMatchObject({ code: '12345670' });
  });
});
