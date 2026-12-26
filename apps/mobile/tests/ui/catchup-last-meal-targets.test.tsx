// planning/test-gaps.md Task 210, native half (F-106 Meal-level calorie and macro targets): the goals screen section
// (totals against targets, one save per double press, no alert offline) and the food day lines (only meals with a
// target; none with F-106 off). The bundle clause is a build check and is not covered here.
import { t } from '@reps/i18n';
import { tMealTargets } from '@reps/i18n/w6food';
import { formatEnergy } from '@reps/domain-food';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { SLOTS, deferred, foodDay, foodEntry, ports, resetFakes, state } from './catchup-food-mocks.ts';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockF106 = true;
const mockTargets: Record<string, jest.Mock> = {};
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
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
  foodMealTargets: new Proxy({}, { get: (_target, name: string) => mockTargets[name] }),
}));
// A getter below, so a test can switch F-106 off after the module has loaded.
// The other sections of the goals screen have their own retry; left out so that only the meal targets could add one.
jest.mock('../../src/features/food/TargetsSection.tsx', () => ({ TargetsSection: () => null }));
jest.mock('../../src/features/food/BudgetSection.tsx', () => ({ BudgetSection: () => null }));
jest.mock('../../src/features/feature-constants.ts', () =>
  Object.defineProperty({ ...jest.requireActual('../../src/features/feature-constants.ts') }, 'FEATURE_F_106', {
    enumerable: true,
    get: () => mockF106,
  }),
);

import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { GoalsScreen } from '../../src/features/food/GoalsScreen.tsx';

const [breakfast, dinner] = SLOTS as [(typeof SLOTS)[number], (typeof SLOTS)[number]];
const TODAY = new Date().toISOString().slice(0, 10);
const target = {
  id: 't1',
  clientId: 'c1',
  mealSlotId: breakfast.id,
  energyKcal: '500',
  proteinG: null,
  fatG: null,
  carbohydrateG: null,
  effectiveFrom: '2020-01-01',
  revision: 1,
};
const progress = () =>
  tMealTargets('food.mealTargets.progress', {
    meal: breakfast.label,
    logged: formatEnergy('120' as never),
    target: formatEnergy('500' as never),
  });
const none = () => tMealTargets('food.mealTargets.none', { meal: dinner.label });
const identity = () => fakeIdentity({ restoreSession: async () => ok(session) });
const openGoals = () => renderInSession(<GoalsScreen />, identity());
const openDay = () => renderInSession(<FoodDayScreen date={null} onDate={jest.fn()} />, identity());
const offline = async () => ({ ok: false as const, error: { kind: 'offline' as const } });

beforeEach(() => {
  resetFakes();
  mockF106 = true;
  mockTargets.getMealTargets = jest.fn(async () => ok([target]));
  mockTargets.setMealTarget = jest.fn(async () => ok(target));
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok(SLOTS));
  ports.foodData.getGoals = jest.fn(async () => ok([]));
  ports.foodData.getFoodDay = jest.fn(async () =>
    ok(foodDay([foodEntry({ mealSlotId: breakfast.id, journalDate: TODAY })])),
  );
});

describe('the goals screen meal targets', () => {
  const save = () => screen.getByRole('button', { name: tMealTargets('food.mealTargets.save') });
  const fill = async () => {
    await fireEvent.press(await screen.findByRole('radio', { name: dinner.label }));
    await fireEvent.changeText(screen.getByLabelText(tMealTargets('food.mealTargets.energy')), '700');
  };

  it('shows each meal with its total against its target', async () => {
    await openGoals();
    expect(await screen.findByText(progress())).toBeTruthy();
    expect(screen.getByText(none())).toBeTruthy();
  });

  it('a double press saves once', async () => {
    const slow = deferred<unknown>();
    mockTargets.setMealTarget = jest.fn(() => slow.promise);
    await openGoals();
    await fill();
    const button = save();
    await act(async () => {
      void fireEvent.press(button);
      void fireEvent.press(button);
    });
    expect(mockTargets.setMealTarget).toHaveBeenCalledTimes(1);
    await act(async () => slow.resolve(ok(target)));
    expect(await screen.findByText(tMealTargets('food.mealTargets.saved'))).toBeTruthy();
    expect(mockTargets.setMealTarget).toHaveBeenCalledTimes(1);
  });

  it('offline with nothing loaded adds neither the section nor an alert', async () => {
    state.online = false;
    mockTargets.getMealTargets = jest.fn(offline);
    await openGoals();
    await waitFor(() => expect(mockTargets.getMealTargets).toHaveBeenCalled());
    expect(screen.queryByText(tMealTargets('food.mealTargets.title'))).toBeNull();
    expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('a read that answers offline adds no alert', async () => {
    mockTargets.getMealTargets = jest.fn(offline);
    ports.foodData.getGoals = jest.fn(async () => ok([]));
    await openGoals();
    await waitFor(() => expect(mockTargets.getMealTargets).toHaveBeenCalled());
    expect(screen.queryByText(tMealTargets('food.mealTargets.title'))).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the food day meal target lines', () => {
  it('has a line only for the meal with a target', async () => {
    await openDay();
    expect(await screen.findByText(progress())).toBeTruthy();
    expect(screen.queryByText(none())).toBeNull();
    expect(screen.queryByText(new RegExp(`^${dinner.label}: `))).toBeNull();
  });

  it('with F-106 off there is no line and the targets are not read', async () => {
    mockF106 = false;
    await openDay();
    expect(await screen.findByText('Iaurt')).toBeTruthy();
    await waitFor(() => expect(ports.foodMealSlots.listMealSlots).toHaveBeenCalled());
    expect(screen.queryByText(progress())).toBeNull();
    expect(mockTargets.getMealTargets).not.toHaveBeenCalled();
  });

  it('with F-106 off the goals screen has no meal target section', async () => {
    mockF106 = false;
    await openGoals();
    expect(await screen.findByText(t('food.goals.none'))).toBeTruthy();
    expect(screen.queryByText(tMealTargets('food.mealTargets.title'))).toBeNull();
    expect(mockTargets.getMealTargets).not.toHaveBeenCalled();
  });
});
