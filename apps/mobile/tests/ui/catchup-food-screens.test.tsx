// D-729 catch-up for Task 896: the native nutrition report, nutrient analysis, saved meals, personal foods and servings,
// meal ideas and routine items (SCR-064, SCR-067, SCR-066, SCR-072, SCR-090, SCR-068).
import { pluralText, t } from '@reps/i18n';
import { act, fireEvent, renderHook, screen, waitFor } from '@testing-library/react-native';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { DAY, deferred, foodDay, foodEntry, ports, resetFakes, state } from './catchup-food-mocks.ts';
import { pickDate } from './date-picker.ts';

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
import { router } from 'expo-router';
import { AnalysisScreen } from '../../src/features/food/AnalysisScreen.tsx';
import { MealIdeasScreen } from '../../src/features/food/MealIdeasScreen.tsx';
import { NutritionReportScreen } from '../../src/features/food/NutritionReportScreen.tsx';
import { PersonalFoodsScreen } from '../../src/features/food/PersonalFoodsScreen.tsx';
import { useRangeLoad } from '../../src/features/food/range.tsx';
import { RoutineScreen } from '../../src/features/food/RoutineScreen.tsx';
import { SavedMealScreen } from '../../src/features/food/SavedMealScreen.tsx';

const food = ports.foodData;
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(await button(name));
const type = async (label: string | RegExp, value: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), value);
/** The drawn food row opens its servings. */
const openRow = () => press(/^Fulgi, /);
const radio = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));
const tick = (name: string | RegExp) => fireEvent.press(screen.getByRole('checkbox', { name }));
const ids = (mock: jest.Mock | undefined) =>
  (mock?.mock.calls ?? []).map((call) => (call[1] as { operationId: string }).operationId);

beforeEach(() => {
  resetFakes();
  food.getGoals = jest.fn(async () => ok([]));
  food.getFoodDay = jest.fn(async () => ok(foodDay()));
});

describe.each([
  {
    screen: 'nutrition report',
    ui: () => <NutritionReportScreen />,
    show: t('food.report.show'),
    empty: t('food.report.empty'),
  },
  {
    screen: 'nutrient analysis',
    ui: () => <AnalysisScreen />,
    show: t('food.analysis.show'),
    empty: t('food.analysis.empty'),
  },
])('$screen', ({ ui, show, empty }) => {
  beforeEach(() => {
    ports.foodSeriesReads.getDailySeries = jest.fn(async () => ok([]));
    ports.foodSeriesReads.getNutrientSeries = jest.fn(async () => ok([]));
  });
  const reads = () => ports.foodSeriesReads.getNutrientSeries;

  it('reads nothing until asked, then says the range is empty', async () => {
    await open(ui());
    await button(show);
    expect(reads()).not.toHaveBeenCalled();
    await press(show);
    expect(await screen.findByText(empty)).toBeTruthy();
  });
  it('refuses a range that ends before it starts and reads nothing', async () => {
    await open(ui());
    await button(show);
    await pickDate(t('food.report.from'), '2026-12-12');
    await pickDate(t('food.report.to'), '2026-12-01');
    await press(show);
    expect(await screen.findByText(t('food.report.rangeInvalid'))).toBeTruthy();
    expect(reads()).not.toHaveBeenCalled();
  });
  it.each([
    ['failed', 'offline', 'food.report.loadFailed'],
    ['truncated', 'truncated', 'state.truncatedPeriod'],
  ] as const)('says a %s read and shows no result', async (_name, kind, key) => {
    ports.foodSeriesReads.getNutrientSeries = jest.fn(async () => err({ kind }));
    await open(ui());
    await press(show);
    expect(await screen.findByText(t(key))).toBeTruthy();
    expect(screen.queryByText(empty)).toBeNull();
  });
});

describe('a missing date', () => {
  it('is named as missing and nothing is read', async () => {
    const load = jest.fn();
    const { result } = await renderHook(() =>
      useRangeLoad({
        initialFrom: DAY as never,
        initialTo: DAY as never,
        load,
        compose: () => ({ kind: 'empty' as const }),
      }),
    );
    await act(async () => result.current.setFrom(''));
    await act(async () => result.current.show());
    expect(result.current.problemKey).toBe('food.report.rangeMissing');
    expect(load).not.toHaveBeenCalled();
  });
});

describe('unknown values are never shown as 0', () => {
  const today = new Date().toISOString().slice(0, 10);
  const nutrients = [
    { journalDate: today, lines: [{ nutrient: 'fibre', total: '0', entriesWithValue: 0, entriesWithout: 2 }] },
  ];
  beforeEach(() => {
    ports.foodSeriesReads.getNutrientSeries = jest.fn(async () => ok(nutrients));
    ports.foodSeriesReads.getDailySeries = jest.fn(async () =>
      ok([
        {
          totals: { journalDate: today, lines: [{ unit: 'kcal', totalUnrounded: '500', entryCount: 2 }] },
          macros: {
            journalDate: today,
            lines: [{ macro: 'protein', total: null, entriesWithValue: 0, entriesWithout: 2 }],
          },
        },
      ]),
    );
  });
  it('report: unknown macros and nutrients read as unknown', async () => {
    await open(<NutritionReportScreen />);
    await press(t('food.report.show'));
    expect(await screen.findByText(`${t('food.report.col.protein')}: ${t('food.report.unknown')}`)).toBeTruthy();
    expect(screen.getByText(t('food.report.nutrientUnknown', { nutrient: t('food.nutrient.fibre') }))).toBeTruthy();
  });
  it('analysis: a nutrient no entry carries reads as unknown', async () => {
    await open(<AnalysisScreen />);
    await press(t('food.analysis.show'));
    // A table row reads as one sentence with its column names.
    const row = [
      t('food.nutrient.fibre'),
      `${t('food.analysis.col.total')}: ${t('food.report.unknown')}`,
      `${t('food.analysis.col.incomplete')}: ${pluralText(t('food.analysis.entries', { n: '2' }), 2)}`,
    ].join(', ');
    expect(await screen.findByLabelText(row)).toBeTruthy();
  });
});

describe('saved meals', () => {
  const meal = { id: 'm1', name: 'Gustare', lines: [] };
  const logName = t('food.savedMeal.log', { name: 'Gustare' });
  beforeEach(() => {
    ports.foodSavedMeals.listSavedMeals = jest.fn(async () => ok([meal]));
    ports.foodSavedMeals.logSavedMeal = jest.fn(async () => ok({ entries: [] }));
    ports.foodSavedMeals.saveSavedMeal = jest.fn(async () => ok(meal));
  });
  const fill = async () => {
    await type(t('food.savedMeal.name'), 'Prânz');
    await tick(/Iaurt/);
  };

  it('logs once on a double press, then shows the day total', async () => {
    const answer = deferred<unknown>();
    ports.foodSavedMeals.logSavedMeal = jest.fn(() => answer.promise);
    food.getFoodDay = jest.fn(async () => ok(foodDay([foodEntry()], '987')));
    await open(<SavedMealScreen date={DAY as never} />);
    const log = await button(logName);
    await fireEvent.press(log);
    await fireEvent.press(log);
    expect(ports.foodSavedMeals.logSavedMeal).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/987/)).toBeNull();
    await act(async () => answer.resolve(ok({ entries: [] })));
    expect(await screen.findByText(/987/)).toBeTruthy();
    expect(ports.foodSavedMeals.logSavedMeal.mock.calls[0]?.[0]).toMatchObject({ mealId: 'm1', journalDate: DAY });
  });
  it('sends nothing offline, neither a log nor a save', async () => {
    state.online = false;
    await open(<SavedMealScreen date={DAY as never} />);
    await press(logName);
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    await fill();
    await press(t('action.save'));
    expect(ports.foodSavedMeals.logSavedMeal).not.toHaveBeenCalled();
    expect(ports.foodSavedMeals.saveSavedMeal).not.toHaveBeenCalled();
  });
  it('saves the ticked entries only, as one meal, once on a double press', async () => {
    food.getFoodDay = jest.fn(async () => ok(foodDay([foodEntry(), foodEntry({ id: 'e2', foodName: 'Orez' })])));
    const answer = deferred<unknown>();
    ports.foodSavedMeals.saveSavedMeal = jest.fn(() => answer.promise);
    await open(<SavedMealScreen date={DAY as never} />);
    await screen.findByRole('checkbox', { name: /Orez/ });
    await fill();
    await press(t('action.save'));
    await press(t('action.save'));
    expect(ports.foodSavedMeals.saveSavedMeal).toHaveBeenCalledTimes(1);
    const sent = ports.foodSavedMeals.saveSavedMeal.mock.calls[0]?.[0] as { name: string; lines: unknown[] };
    expect(sent.name).toBe('Prânz');
    expect(sent.lines).toEqual([expect.objectContaining({ foodName: 'Iaurt' })]);
    await act(async () => answer.resolve(ok(meal)));
    expect(await screen.findByText(t('food.savedMeal.saved'))).toBeTruthy();
  });
  it('asks for a name and for entries before sending, and offers no energy-only entry', async () => {
    food.getFoodDay = jest.fn(async () =>
      ok(foodDay([foodEntry(), foodEntry({ id: 'e2', foodName: 'Ciorbă', route: 'energy_only' })])),
    );
    await open(<SavedMealScreen date={DAY as never} />);
    await screen.findByRole('checkbox', { name: /Iaurt/ });
    expect(screen.queryByRole('checkbox', { name: /Ciorbă/ })).toBeNull();
    await press(t('action.save'));
    expect(await screen.findByText(t('food.savedMeal.nameRequired'))).toBeTruthy();
    await type(t('food.savedMeal.name'), 'Prânz');
    await press(t('action.save'));
    expect(await screen.findByText(t('food.savedMeal.linesRequired'))).toBeTruthy();
    expect(ports.foodSavedMeals.saveSavedMeal).not.toHaveBeenCalled();
  });
});

describe('personal foods and servings', () => {
  const saved = { id: 'p1', name: 'Fulgi', basis: 'per_100_g', energyUnit: 'kcal', energyValue: '370' };
  beforeEach(() => {
    ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () => ok([]));
    ports.foodPersonalFoods.savePersonalFood = jest.fn(async () => ok(saved));
    ports.foodServings.listServings = jest.fn(async () => ok([]));
  });
  const fill = async () => {
    await type(t('food.personal.name'), 'Fulgi');
    await radio(t('food.basis.per100g'));
    await type(t('food.personal.energyValue'), '370');
    await radio(t('food.unit.kcal'));
  };

  it('blocks Save until a basis is chosen', async () => {
    await open(<PersonalFoodsScreen />);
    expect(await button(t('food.personal.save'))).toBeDisabled();
    expect(screen.getByText(t('food.personal.basisNeeded'))).toBeTruthy();
    await radio(t('food.basis.per100g'));
    expect(screen.getByRole('button', { name: t('food.personal.save') })).toBeEnabled();
  });
  it('shows the field errors and sends nothing', async () => {
    await open(<PersonalFoodsScreen />);
    await button(t('food.personal.save'));
    await radio(t('food.basis.per100g'));
    await press(t('food.personal.save'));
    expect(await screen.findByText(t('food.personal.name.required'))).toBeTruthy();
    expect(screen.getByText(t('food.personal.energyUnit.required'))).toBeTruthy();
    expect(screen.getByText(t('food.personal.energyValue.required_non_negative'))).toBeTruthy();
    expect(ports.foodPersonalFoods.savePersonalFood).not.toHaveBeenCalled();
  });
  it('locks the fields after an unconfirmed save and Retry resends the same id and values', async () => {
    ports.foodPersonalFoods.savePersonalFood = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok(saved));
    await open(<PersonalFoodsScreen />);
    await button(t('food.personal.save'));
    await fill();
    await press(t('food.personal.save'));
    const retry = await button(t('action.retry'));
    expect(screen.getByLabelText(t('food.personal.name'))).toHaveProp('editable', false);
    await fireEvent.changeText(screen.getByLabelText(t('food.personal.name')), 'Altceva');
    await fireEvent.press(retry);
    await waitFor(() => expect(ports.foodPersonalFoods.savePersonalFood).toHaveBeenCalledTimes(2));
    const calls = ports.foodPersonalFoods.savePersonalFood.mock.calls;
    expect(calls[1]?.[0]).toEqual(calls[0]?.[0]);
    const [first, second] = ids(ports.foodPersonalFoods.savePersonalFood);
    expect(second).toBe(first);
    expect(await screen.findByText(t('food.personal.saved'))).toBeTruthy();
  });
  it('locks a serving after an unconfirmed save and Retry resends the same id', async () => {
    ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () => ok([saved]));
    ports.foodServings.saveServing = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok({}));
    await open(<PersonalFoodsScreen />);
    await openRow();
    await type(new RegExp(`^${t('food.serving.name')}`), 'Bol');
    await type(new RegExp(`^${t('food.serving.grams')}`), '40');
    await press(new RegExp(`^${t('food.serving.save')}`));
    const retry = await button(new RegExp(`^${t('action.retry')}`));
    expect(screen.getByLabelText(new RegExp(`^${t('food.serving.grams')}`))).toHaveProp('editable', false);
    await fireEvent.press(retry);
    await waitFor(() => expect(ports.foodServings.saveServing).toHaveBeenCalledTimes(2));
    const [first, second] = ids(ports.foodServings.saveServing);
    expect(second).toBe(first);
  });
  it('offers no serving form for a food per 100 mL', async () => {
    ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () => ok([{ ...saved, basis: 'per_100_ml' }]));
    await open(<PersonalFoodsScreen />);
    await openRow();
    expect(await screen.findByText(t('food.serving.basis.mass_only'))).toBeTruthy();
    expect(screen.queryByLabelText(new RegExp(`^${t('food.serving.grams')}`))).toBeNull();
    expect(screen.queryByRole('button', { name: new RegExp(`^${t('food.serving.save')}`) })).toBeNull();
  });
});

describe('meal ideas', () => {
  const goal = {
    id: 'g1',
    setBy: 'client',
    effectiveFrom: '2020-01-01',
    energy: { value: '2000', unit: 'kcal' },
  };
  beforeEach(() => {
    food.getGoals = jest.fn(async () => ok([goal]));
    ports.mealIdeasReads.getMealIdeas = jest.fn(async () =>
      ok({ kind: 'none', remaining: '300', energyUnit: 'kcal', otherUnitRecipes: 0 }),
    );
  });

  it('sends nothing on a day with no goal', async () => {
    food.getGoals = jest.fn(async () => ok([]));
    await open(<MealIdeasScreen date={DAY as never} />);
    expect(await screen.findByText(t('food.ideas.noGoal'))).toBeTruthy();
    expect(ports.mealIdeasReads.getMealIdeas).not.toHaveBeenCalled();
    await press(t('food.goals.link'));
    expect(router.push).toHaveBeenCalledWith('/food/goals');
  });
  it('asks with the goal as the limit and says when nothing fits', async () => {
    await open(<MealIdeasScreen date={DAY as never} />);
    expect(await screen.findByText(t('food.ideas.empty'))).toBeTruthy();
    expect(ports.mealIdeasReads.getMealIdeas).toHaveBeenCalledWith({
      journalDate: DAY,
      limitEnergy: '2000',
      energyUnit: 'kcal',
    });
  });
  it('shows a refusal with a retry that asks again', async () => {
    ports.mealIdeasReads.getMealIdeas = jest.fn(async () => err({ kind: 'offline' }));
    await open(<MealIdeasScreen date={DAY as never} />);
    await press(t('action.retry'));
    await waitFor(() => expect(ports.mealIdeasReads.getMealIdeas).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(t('food.ideas.empty'))).toBeNull();
  });
  it('offers no retry for a unit mismatch', async () => {
    ports.mealIdeasReads.getMealIdeas = jest.fn(async () =>
      err({ kind: 'unit_mismatch', energyUnit: 'kJ', otherUnit: 'kcal' }),
    );
    await open(<MealIdeasScreen date={DAY as never} />);
    expect(await screen.findByText(t('food.ideas.unitMismatch'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
  });
});

describe('routine items', () => {
  beforeEach(() => {
    ports.foodSuggestions.getRoutineSources = jest.fn(async () => ok({ items: [] }));
    ports.foodRoutineItems.saveRoutineItem = jest.fn(async () => ok({}));
  });
  const openForm = async () => {
    await open(<RoutineScreen itemId={null} />);
    await press(t('food.routine.add'));
  };

  it('refuses an empty form and sends nothing', async () => {
    await openForm();
    await press(t('action.save'));
    for (const key of [
      'form.number',
      'food.form.unitRequired',
      'food.form.basisRequired',
      'food.form.portionPositive',
      'food.routine.needDay',
    ] as const) {
      expect(await screen.findByText(t(key))).toBeTruthy();
    }
    expect(ports.foodRoutineItems.saveRoutineItem).not.toHaveBeenCalled();
  });
  it('refuses negative energy and a zero portion', async () => {
    await openForm();
    await type(t('food.form.value'), '-1');
    await type(t('food.form.portion'), '0');
    await press(t('action.save'));
    expect(await screen.findByText(t('form.notNegative'))).toBeTruthy();
    expect(screen.getByText(t('food.form.portionPositive'))).toBeTruthy();
    expect(ports.foodRoutineItems.saveRoutineItem).not.toHaveBeenCalled();
  });
  it('saves a complete item once with the chosen days', async () => {
    await openForm();
    await type(t('food.form.value'), '80');
    await radio(t('food.unit.kcal'));
    await radio(t('food.basis.per100g'));
    await type(t('food.form.portion'), '150');
    await tick(t('food.weekday.3'));
    await tick(t('food.weekday.1'));
    await press(t('action.save'));
    await waitFor(() => expect(ports.foodRoutineItems.saveRoutineItem).toHaveBeenCalledTimes(1));
    expect(ports.foodRoutineItems.saveRoutineItem?.mock.calls[0]?.[0]).toMatchObject({
      labelEnergyValue: '80',
      portionQuantity: '150',
      weekdays: [1, 3],
      active: true,
    });
  });
});
