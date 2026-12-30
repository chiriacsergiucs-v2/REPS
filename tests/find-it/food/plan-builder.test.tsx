// Tasks 318, 320, 322: the plan generator screen with its three entries (goal, meal grid, training week). A draft is
// shown first and nothing is saved until the client confirms; `plannedSlots` is sent only when a slot is unticked.
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { MealPlanInput } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS, type Width } from '../setup.tsx';

const hold = vi.hoisted(() => ({ savePlan: vi.fn(), readWeekSchedule: vi.fn() }));
const SLOTS = [
  { id: 'bbbbbbbb-1111-4000-8000-000000000001', label: 'Mic dejun', position: 1, revision: 1 },
  { id: 'bbbbbbbb-1111-4000-8000-000000000002', label: 'Prânz', position: 2, revision: 1 },
  { id: 'bbbbbbbb-1111-4000-8000-000000000003', label: 'Cină', position: 3, revision: 1 },
] as const;
const RECIPE = 'cccccccc-1111-4000-8000-000000000001';

vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const answer = (value: unknown) => async () => ({ ok: true, value });
  return {
    ...(await original<Record<string, unknown>>()),
    foodPlans: { listPlans: answer([]), listItemEnergy: answer([]), savePlan: hold.savePlan },
    foodPersonalFoods: { listPersonalFoods: answer([]) },
    foodRecipes: {
      listSummaries: answer([]),
      listRecipes: answer([
        { id: 'cccccccc-1111-4000-8000-000000000001', name: 'Terci', ingredients: [], batchWeightGrams: '500' },
      ]),
    },
    foodMealSlots: {
      listMealSlots: answer(
        ['Mic dejun', 'Prânz', 'Cină'].map((label, i) => ({
          id: `bbbbbbbb-1111-4000-8000-00000000000${i + 1}`,
          label,
          position: i + 1,
          revision: 1,
        })),
      ),
    },
  };
});
vi.mock('../../../apps/web/src/domains/strength/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  backendScheduleServer: { readWeekSchedule: hold.readWeekSchedule },
}));

const goalFood = () => {
  const food = fakeFood();
  food.goals.push({
    id: 'dddddddd-1111-4000-8000-000000000001' as Uuid,
    clientId: CLIENT.id,
    setBy: CLIENT.id,
    energy: { value: '2000', unit: 'kcal' },
    proteinG: '150',
    fatG: null,
    carbohydrateG: '200',
    effectiveFrom: '2026-12-01' as CivilDate,
    revision: 1,
  } as (typeof food.goals)[number]);
  return food;
};

const open = (route: string, food = fakeFood(), width: Width = 390) =>
  renderApp({ route, account: CLIENT, width, data: { food } });
const submit = () => screen.getByRole('button', { name: tPlan('food.plan.generate.submit') });
const saveButton = () => screen.queryByRole('button', { name: tPlan('food.plan.generate.save') });
const alertText = () =>
  screen
    .getAllByRole('alert')
    .map((a) => a.textContent)
    .join('');

async function chooseRecipes(user: UserEvent) {
  for (const slot of SLOTS) {
    const group = screen.getByRole('group', { name: tPlan('food.plan.generate.recipes', { meal: slot.label }) });
    await user.click(within(group).getByRole('checkbox', { name: 'Terci' }));
  }
  await user.type(screen.getByRole('textbox', { name: new RegExp('Porție Terci') }), '250');
}
/** Types the energy by hand: the prefilled "2.000" is read back as 2 (see the failing case below). */
async function retypeEnergy(user: UserEvent) {
  const box = screen.getByRole('textbox', { name: /Energie/ });
  await user.clear(box);
  await user.type(box, '2000');
}
async function chooseDayTypes(user: UserEvent) {
  for (const radio of screen.getAllByRole('radio', { name: tPlan('food.plan.generate.easy') })) {
    await user.click(radio);
  }
}

beforeEach(() => {
  hold.savePlan
    .mockReset()
    .mockImplementation(async (input: MealPlanInput) =>
      ok({ id: 'aaaaaaaa-1111-4000-8000-000000000001', weekStart: input.weekStart, revision: 1, items: [] }),
    );
  hold.readWeekSchedule.mockReset().mockResolvedValue(ok({ days: [] }));
});

describe('Task 322 plan from the goal', () => {
  test.each(WIDTHS)('at %i px the draft is shown first and saved only on confirm', async (width) => {
    const { user } = open('/mancare/plan/obiectiv', goalFood(), width);
    await screen.findByRole('button', { name: tPlan('food.plan.generate.submit') });
    await chooseDayTypes(user);
    await chooseRecipes(user);
    await user.click(submit());
    await screen.findByRole('region', { name: tPlan('food.plan.generate.preview') });
    // Audit fc4 B4 (UI-7): the new draft takes focus.
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: tPlan('food.plan.generate.preview') }));
    expect(hold.savePlan).not.toHaveBeenCalled();
    await user.click(saveButton() as HTMLElement);
    await screen.findByText(tPlan('food.plan.generate.saved'));
    expect(hold.savePlan).toHaveBeenCalledTimes(1);
    const [input, opts] = hold.savePlan.mock.calls[0] as [MealPlanInput, { operationId: string }];
    expect(input.source).toBe('generator');
    // Tuesday to Sunday, three meals a day; every slot ticked, so no selection is sent.
    expect(input.items).toHaveLength(18);
    expect('plannedSlots' in input).toBe(false);
    expect(opts.operationId).toBeTruthy();
    expect(screen.getByRole('link', { name: tPlan('food.plan.generate.open') })).toBeTruthy();
  });

  test('typed generator errors show Romanian messages and nothing to save', async () => {
    const { user } = open('/mancare/plan/obiectiv', goalFood());
    await screen.findByRole('button', { name: tPlan('food.plan.generate.submit') });
    await user.click(submit());
    expect(alertText()).toContain(tPlan('food.plan.generate.needDayTypes'));
    await chooseDayTypes(user);
    await user.click(submit());
    expect(alertText()).toContain(tPlan('food.plan.generate.noRecipes'));
    expect(saveButton()).toBeNull();
  });

  test('without a goal it says so and links to the goals', async () => {
    const { user } = open('/mancare/plan/obiectiv');
    await screen.findByRole('link', { name: tPlan('food.plan.generate.goals') });
    await chooseDayTypes(user);
    await user.click(submit());
    expect(alertText()).toContain(tPlan('food.plan.generate.noGoal'));
    expect(hold.savePlan).not.toHaveBeenCalled();
  });

  test('a refused save is told beside the save button', async () => {
    hold.savePlan.mockResolvedValueOnce(err({ kind: 'offline' }));
    const { user } = open('/mancare/plan/obiectiv', goalFood());
    await screen.findByRole('button', { name: tPlan('food.plan.generate.submit') });
    await chooseDayTypes(user);
    await chooseRecipes(user);
    await user.click(submit());
    await user.click(saveButton() as HTMLElement);
    const preview = screen.getByRole('region', { name: tPlan('food.plan.generate.preview') });
    await waitFor(() => expect(within(preview).getByRole('alert').textContent).toBe(t('error.offlineWrite')));
    expect(screen.getAllByRole('alert').filter((a) => a.textContent !== '')).toHaveLength(1);
  });

  test('an unconfirmed save is repeated with the same input and operation id', async () => {
    hold.savePlan.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    const { user } = open('/mancare/plan/obiectiv', goalFood());
    await screen.findByRole('button', { name: tPlan('food.plan.generate.submit') });
    await chooseDayTypes(user);
    await chooseRecipes(user);
    await user.click(submit());
    await user.click(saveButton() as HTMLElement);
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(1));
    await user.click(saveButton() as HTMLElement);
    await screen.findByText(tPlan('food.plan.generate.saved'));
    expect(hold.savePlan.mock.calls[1]).toEqual(hold.savePlan.mock.calls[0]);
  });
});

describe('Run 927-929 offline retry', () => {
  test('a retry made offline keeps the unconfirmed save held', async () => {
    hold.savePlan.mockResolvedValueOnce(err({ kind: 'unconfirmed' })).mockResolvedValueOnce(err({ kind: 'offline' }));
    const { user } = open('/mancare/plan/obiectiv', goalFood());
    await screen.findByRole('button', { name: tPlan('food.plan.generate.submit') });
    await chooseDayTypes(user);
    await chooseRecipes(user);
    await user.click(submit());
    await user.click(saveButton() as HTMLElement);
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(1));
    await user.click(saveButton() as HTMLElement);
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('radio', { name: tPlan('food.plan.generate.thisWeek') }).matches(':disabled')).toBe(true);
  });
});

describe('Task 320 meal grid', () => {
  const cell = (weekday: 1 | 3 | 7, meal: string) =>
    screen.getByRole('checkbox', {
      name: tPlan('food.plan.slots.cell', { day: t(`food.weekday.${weekday}`), meal }),
    });

  test('each cell has its own label; an unticked slot gets no meal and the selection is saved', async () => {
    const { user } = open('/mancare/plan/sloturi');
    await screen.findByRole('button', { name: tPlan('food.plan.generate.submit') });
    // Targets are the client's own: none is filled in without a goal.
    for (const field of ['energy', 'protein', 'carbs'] as const) {
      const box = screen.getByRole('textbox', {
        name: new RegExp(tPlan(`food.plan.generate.${field}`).replace(/ \(.*/, '')),
      });
      expect((box as HTMLInputElement).value).toBe('');
    }
    await chooseDayTypes(user);
    await chooseRecipes(user);
    await user.click(submit());
    expect(alertText()).toContain(tPlan('food.plan.generate.needTargets'));
    await user.type(screen.getByRole('textbox', { name: /Energie/ }), '2000');
    await user.type(screen.getByRole('textbox', { name: /Proteine/ }), '150');
    await user.type(screen.getByRole('textbox', { name: /Carbohidrați/ }), '200');
    const off = cell(7, 'Cină') as HTMLInputElement;
    off.focus();
    await user.keyboard(' ');
    expect(off.checked).toBe(false);
    await user.click(submit());
    await user.click(saveButton() as HTMLElement);
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(1));
    const input = hold.savePlan.mock.calls[0]?.[0] as MealPlanInput;
    expect(input.items).toHaveLength(17);
    expect(input.items.filter((i) => i.weekday === 7).map((i) => i.mealSlotId)).toEqual([SLOTS[0].id, SLOTS[1].id]);
    expect(input.items.every((i) => i.recipeId === RECIPE)).toBe(true);
    // The stored selection covers the whole week, minus the one unticked pair.
    expect(input.plannedSlots).toHaveLength(20);
    expect(input.plannedSlots).not.toContainEqual({ weekday: 7, mealSlotId: SLOTS[2].id });
  });
});

describe('Task 318 plan after the training week', () => {
  test('an empty schedule says so and the day types are chosen by hand', async () => {
    const { user } = open('/mancare/plan/automat', goalFood());
    await screen.findByText(tPlan('food.plan.training.empty'));
    expect(screen.getAllByRole('radio', { name: tPlan('food.plan.generate.hard') })).toHaveLength(7);
    await retypeEnergy(user);
    await chooseDayTypes(user);
    await chooseRecipes(user);
    await user.click(submit());
    expect(alertText()).toBe('');
    expect(await screen.findByRole('region', { name: tPlan('food.plan.generate.preview') })).toBeTruthy();
  });

  test('the energy prefilled from the goal is usable as it is', async () => {
    const { user } = open('/mancare/plan/automat', goalFood());
    await screen.findByText(tPlan('food.plan.training.empty'));
    await chooseDayTypes(user);
    await chooseRecipes(user);
    await user.click(submit());
    expect(alertText()).toBe('');
  });

  test('a failed schedule read says so', async () => {
    hold.readWeekSchedule.mockResolvedValue(err({ kind: 'offline' }));
    open('/mancare/plan/automat', goalFood());
    expect(await screen.findByText(tPlan('food.plan.training.failed'))).toBeTruthy();
  });

  test('the schedule gives the day types, the draft shows them and the save carries an operation id', async () => {
    hold.readWeekSchedule.mockResolvedValue(
      ok({ days: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, dayType: weekday === 2 ? 'hard' : 'rest' })) }),
    );
    const { user } = open('/mancare/plan/automat', goalFood());
    await screen.findByRole('button', { name: tPlan('food.plan.generate.submit') });
    await waitFor(() => expect(screen.getAllByRole('radio', { checked: true }).length).toBeGreaterThanOrEqual(7));
    expect(hold.readWeekSchedule).toHaveBeenCalledWith('2026-12-07');
    await retypeEnergy(user);
    await chooseRecipes(user);
    await user.click(submit());
    const preview = await screen.findByRole('region', { name: tPlan('food.plan.generate.preview') });
    expect(within(preview).getByText(tPlan('food.plan.generate.hard'))).toBeTruthy();
    expect(within(preview).getAllByText(tPlan('food.plan.generate.rest'))).toHaveLength(5);
    expect(within(preview).getAllByText(/Mic dejun: Terci, 250 g/)).toHaveLength(6);
    await user.click(saveButton() as HTMLElement);
    await waitFor(() => expect(hold.savePlan).toHaveBeenCalledTimes(1));
    expect(hold.savePlan.mock.calls[0]?.[1]).toMatchObject({ operationId: expect.any(String) });
  });
});
