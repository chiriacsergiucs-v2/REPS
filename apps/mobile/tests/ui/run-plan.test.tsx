// The meal plan screens of the run (F-109, F-110, F-112, F-113, F-129): week, review and builder, with the training-week
// and grid routes. Loading, failed read with Retry, and each write with one operation id across a retry (ADR-010).
import { RID, RID2, TODAY, WEEKDAY, mockPorts, opId, open, press, recipe, recipeReads, retry } from './run-mocks.ts';
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import { tRecipe } from '@reps/i18n/food-recipe';
import { weekStartOf } from '@reps/domain-food';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import SlotsRoute from '../../app/(app)/food/plan/slots.tsx';
import TrainingRoute from '../../app/(app)/food/plan/training.tsx';
import { PlanBuilderScreen } from '../../src/features/food/PlanBuilderScreen.tsx';
import { PlanReviewScreen } from '../../src/features/food/PlanReviewScreen.tsx';
import { PlanScreen } from '../../src/features/food/PlanScreen.tsx';
import { SLOTS, deferred, ports } from './catchup-food-mocks.ts';
import { ACCOUNT_ID, err, ok } from './harness.tsx';

const mockSchedule = jest.fn();
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  backendScheduleServer: { readWeekSchedule: (week: string) => mockSchedule(week) },
}));

const PLAN = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const ITEM = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const plan = (over: Record<string, unknown> = {}, item: Record<string, unknown> = {}) => ({
  id: PLAN,
  clientId: ACCOUNT_ID,
  weekStart: weekStartOf(TODAY),
  source: 'self',
  status: 'draft',
  plannedSlots: null,
  items: [
    {
      id: ITEM,
      locked: false,
      weekday: WEEKDAY,
      mealSlotId: SLOTS[0]?.id,
      recipeId: RID,
      foodId: null,
      portion: '250',
      ...item,
    },
  ],
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: null,
  revision: 2,
  ...over,
});
const unconfirmedThen = (value: unknown) =>
  jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
    .mockResolvedValue(ok(value));
const readFails = () => jest.fn().mockResolvedValueOnce(err({ kind: 'invalid' }));

function planReads(plans: unknown[] = [plan()]) {
  recipeReads([recipe(), recipe({ id: RID2, name: 'Supă' })]);
  mockPorts.foodPlans.listPlans = jest.fn(async () => ok(plans));
  mockPorts.foodPlans.listItemEnergy = jest.fn(async () => ok([]));
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok(SLOTS));
  ports.foodData.getGoals = jest.fn(async () => ok([]));
}

describe.each([
  ['week', () => <PlanScreen />],
  ['review', () => <PlanReviewScreen />],
  ['builder', () => <PlanBuilderScreen variant="goal" grid={false} />],
] as const)('plan %s reads', (_name, ui) => {
  it('shows the loading line', async () => {
    planReads();
    mockPorts.foodPlans.listPlans = jest.fn(() => deferred().promise);
    await open(ui());
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
  it('shows the error with Retry and reads again', async () => {
    planReads();
    mockPorts.foodPlans.listPlans = readFails().mockResolvedValue(ok([plan()]));
    await open(ui());
    await retry();
    await waitFor(() => expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull());
    expect(mockPorts.foodPlans.listPlans).toHaveBeenCalledTimes(2);
  });
});

describe('week plan', () => {
  it('activates a draft once: a second press after no answer sends the same id', async () => {
    planReads();
    mockPorts.foodPlans.activatePlan = unconfirmedThen(plan({ status: 'active', revision: 3 }));
    await open(<PlanScreen />);
    const send = () => press(tPlan('food.plan.activate'));
    await send();
    await waitFor(() => expect(mockPorts.foodPlans.activatePlan).toHaveBeenCalledTimes(1));
    await send();
    await waitFor(() => expect(screen.queryByRole('button', { name: tPlan('food.plan.activate') })).toBeNull());
    const sent = mockPorts.foodPlans.activatePlan;
    expect(opId(sent, 1)).toBe(opId(sent, 0));
  });
  it('saves an added meal; Save after no answer resends the same id and plan', async () => {
    planReads([]);
    mockPorts.foodPlans.savePlan = unconfirmedThen(plan());
    await open(<PlanScreen />);
    await press(tPlan('food.plan.add'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Terci' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Cină' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: t('food.weekday.1') }));
    await fireEvent.changeText(screen.getByLabelText(`${t('food.detail.portion')} (${t('food.measure.g')})`), '200');
    const adds = screen.getAllByRole('button', { name: tPlan('food.plan.add') });
    await fireEvent.press(adds[adds.length - 1] as (typeof adds)[number]);
    await press(tPlan('food.plan.save'));
    await waitFor(() => expect(mockPorts.foodPlans.savePlan).toHaveBeenCalledTimes(1));
    await press(tPlan('food.plan.save'));
    expect(await screen.findByText(tPlan('food.plan.saved'))).toBeTruthy();
    const sent = mockPorts.foodPlans.savePlan;
    expect(opId(sent, 1)).toBe(opId(sent, 0));
    expect(sent.mock.calls[1]?.[0]).toEqual(sent.mock.calls[0]?.[0]);
  });
});

describe('plan review', () => {
  it('locks a meal once across a retry', async () => {
    planReads();
    mockPorts.foodPlans.lockItem = unconfirmedThen(plan({ revision: 3 }, { locked: true }));
    await open(<PlanReviewScreen />);
    const name = new RegExp(`^${tPlan('food.plan.lock')}:`);
    await press(name);
    await waitFor(() => expect(mockPorts.foodPlans.lockItem).toHaveBeenCalledTimes(1));
    await press(name);
    expect(await screen.findByRole('button', { name: new RegExp(`^${tPlan('food.plan.unlock')}:`) })).toBeTruthy();
    const sent = mockPorts.foodPlans.lockItem;
    expect(opId(sent, 1)).toBe(opId(sent, 0));
  });
  it('swaps the recipe of a meal from the candidates', async () => {
    planReads();
    mockPorts.foodPlans.listSwapCandidates = jest.fn(async () => ok([{ id: RID2, name: 'Supă' }]));
    mockPorts.foodPlans.swapItem = jest.fn(async () => ok(plan({ revision: 3 }, { recipeId: RID2 })));
    await open(<PlanReviewScreen />);
    await press(new RegExp(`^${tPlan('food.plan.swap')}:`));
    await fireEvent.press(await screen.findByText('Supă'));
    await waitFor(() => expect(mockPorts.foodPlans.swapItem).toHaveBeenCalledTimes(1));
    expect(mockPorts.foodPlans.swapItem?.mock.calls[0]?.[0]).toMatchObject({ itemId: ITEM, recipeId: RID2 });
    expect((await screen.findAllByText('Mic dejun · Supă')).length).toBeGreaterThan(0);
  });
  it('writes the day to the diary only after the question, once across a retry', async () => {
    planReads();
    mockPorts.foodPlanDiary.addDay = unconfirmedThen({});
    await open(<PlanReviewScreen />);
    const add = async () => {
      await press(tPlan('food.plan.diary.add'));
      expect(mockPorts.foodPlanDiary.addDay?.mock.calls.length ?? 0).toBeLessThan(2);
      await press(tPlan('food.plan.diary.confirmAction'));
    };
    await add();
    await waitFor(() => expect(mockPorts.foodPlanDiary.addDay).toHaveBeenCalledTimes(1));
    await add();
    expect(await screen.findByText(tPlan('food.plan.diary.done'))).toBeTruthy();
    expect(opId(mockPorts.foodPlanDiary.addDay, 1)).toBe(opId(mockPorts.foodPlanDiary.addDay, 0));
  });
});

const allDays = () => ok({ days: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, dayType: 'easy' })) });

describe('plan builder', () => {
  it('failed training week offers Retry, then the generated draft is saved once across a retry', async () => {
    planReads([]);
    const third = { id: 'abababab-abab-4bab-8bab-abababababab', label: 'Prânz', position: 3, revision: 4 };
    ports.foodMealSlots.listMealSlots = jest.fn(async () => ok([...SLOTS, third]));
    mockSchedule
      .mockReset()
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(allDays());
    mockPorts.foodPlans.savePlan = unconfirmedThen(plan());
    await open(<TrainingRoute />);
    expect(await screen.findByText(tPlan('food.plan.training.failed'))).toBeTruthy();
    await retry();
    await waitFor(() => expect(screen.queryByText(tPlan('food.plan.training.failed'))).toBeNull());
    for (const [field, value] of [
      ['energy', '2000'],
      ['protein', '120'],
      ['carbs', '200'],
    ] as const) {
      await fireEvent.changeText(screen.getByLabelText(tPlan(`food.plan.generate.${field}`)), value);
    }
    for (const box of screen.getAllByRole('checkbox', { name: /^Terci, / })) await fireEvent.press(box);
    await fireEvent.changeText(screen.getByLabelText(tPlan('food.plan.generate.portion', { recipe: 'Terci' })), '200');
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
    await press(tPlan('food.plan.generate.submit'));
    // The generated preview takes screen-reader focus, so it is read out (audit fc4 MOB-9).
    await waitFor(() => expect(focus).toHaveBeenCalledWith(expect.anything(), 'focus'));
    focus.mockRestore();
    await press(tPlan('food.plan.generate.save'));
    await waitFor(() => expect(mockPorts.foodPlans.savePlan).toHaveBeenCalledTimes(1));
    await press(tPlan('food.plan.generate.save'));
    expect(await screen.findByText(tPlan('food.plan.generate.saved'))).toBeTruthy();
    const sent = mockPorts.foodPlans.savePlan;
    expect(opId(sent, 1)).toBe(opId(sent, 0));
    expect(sent.mock.calls[1]?.[0]).toEqual(sent.mock.calls[0]?.[0]);
  });
  it('the grid route shows one box per day and meal', async () => {
    planReads([]);
    await open(<SlotsRoute />);
    const cell = tPlan('food.plan.slots.cell', { day: t('food.weekday.1'), meal: 'Cină' });
    const box = await screen.findByRole('checkbox', { name: cell });
    expect(box).toBeChecked();
    await fireEvent.press(box);
    expect(screen.getByRole('checkbox', { name: cell })).not.toBeChecked();
    await press(tPlan('food.plan.slots.all'));
    expect(screen.getByRole('checkbox', { name: cell })).toBeChecked();
  });
});

describe('plan builder recipes', () => {
  it('names each checkbox by recipe and meal', async () => {
    planReads();
    await open(<PlanBuilderScreen variant="goal" grid={false} />);
    for (const slot of SLOTS) {
      expect(await screen.findByRole('checkbox', { name: `Terci, ${slot.label}` })).toBeTruthy();
    }
  });
});

// Task 928: the add dialog's cook-time filter narrows what is offered and says how many are left.
it('filters the offered recipes by cook time and says how many are shown', async () => {
  planReads();
  recipeReads([recipe({ cookMinutes: 10 }), recipe({ id: RID2, name: 'Supă', cookMinutes: 45 })]);
  await open(<PlanScreen />);
  await press(tPlan('food.plan.add'));
  await fireEvent.press(screen.getByRole('radio', { name: tRecipe('food.filter.under15') }));
  expect(screen.getByRole('radio', { name: 'Terci' })).toBeTruthy();
  expect(screen.queryByRole('radio', { name: 'Supă' })).toBeNull();
  expect(screen.getByText(tRecipe('food.filter.optionsShown', { n: '1' }))).toBeTruthy();
});
