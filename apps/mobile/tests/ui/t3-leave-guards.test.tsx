// planning/test-gaps.md (UI audit B6): the leave guards of phone forms outside the workout screens. A clean form leaves
// freely; a dirty one asks before it closes and goes on only after "discard".
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import { tPrep } from '@reps/i18n/food-prep';
import { tRunA } from '@reps/i18n/run-a';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockDispatch = jest.fn();
const mockGuard: { on: boolean; leave: (event: { repeat: () => void }) => void } = {
  on: false,
  leave: () => undefined,
};
const mockGuards = new Map<string, typeof mockGuard>();
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn(), canGoBack: () => true },
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
  useNavigation: () => ({ dispatch: mockDispatch }),
  // As in React Navigation, each call is its own guard and the screen is held while any of them is on: a part inside a
  // LeaveScope calls it with false next to the screen's one.
  usePreventRemove: (on: boolean, leave: typeof mockGuard.leave) => {
    const React = jest.requireActual<typeof import('react')>('react');
    const id = React.useId();
    const apply = () => {
      const held = [...mockGuards.values()].find((guard) => guard.on);
      Object.assign(mockGuard, { on: held !== undefined, leave: held?.leave ?? leave });
    };
    mockGuards.set(id, { on, leave });
    apply();
    React.useEffect(
      () => () => {
        mockGuards.delete(id);
        apply();
      },
      [id],
    );
  },
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
  Redirect: () => null,
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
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
  },
  clearImportSession: jest.fn(),
}));
const mockReads: Record<string, unknown> = {};
jest.mock('@reps/domain-food', () => {
  // Every read answers empty unless a test put a value in `mockReads`.
  const port = new Proxy({}, { get: (_t, name: string) => async () => ({ ok: true, value: mockReads[name] ?? [] }) });
  return {
    ...jest.requireActual('@reps/domain-food'),
    foodData: port,
    foodPersonalFoods: port,
    foodServings: port,
    foodSavedMeals: port,
    foodRecipes: port,
    foodPrep: port,
    foodPlan: port,
    foodPlans: port,
    foodMealSlots: port,
  };
});

import { TrainerGoalForm } from '../../src/features/coaching/TrainerGoalForm.tsx';
import { GoalsScreen } from '../../src/features/food/GoalsScreen.tsx';
import { PersonalFoodsScreen } from '../../src/features/food/PersonalFoodsScreen.tsx';
import { PlanBuilderScreen } from '../../src/features/food/PlanBuilderScreen.tsx';
import { PlanScreen } from '../../src/features/food/PlanScreen.tsx';
import { RecipeLinkScreen } from '../../src/features/food/RecipeLinkScreen.tsx';
import { RecipeStepsEditor } from '../../src/features/food/RecipeStepsEditor.tsx';
import { SavedMealScreen } from '../../src/features/food/SavedMealScreen.tsx';

let alert: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  Object.assign(mockGuard, { on: false, leave: () => undefined });
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  mockReads.getFoodDay = { date: '2026-12-01', entries: [], totals: { journalDate: '2026-12-01', lines: [] } };
  mockReads.listRecipes = [{ id: 'r1', name: 'Supă', sourceUrl: null, revision: 1 }];
});

it.each([
  ['personal food', <PersonalFoodsScreen key="p" />, () => t('food.personal.name')],
  ['saved meal', <SavedMealScreen key="s" date={null} />, () => t('food.savedMeal.name')],
  ['recipe link', <RecipeLinkScreen key="r" recipeId={'r1' as never} />, () => tRunA('food.recipe.sourceUrl')],
  [
    'trainer goal',
    <TrainerGoalForm
      key="g"
      accountId={ACCOUNT_ID}
      clientId={'77777777-7777-4777-8777-777777777777' as never}
      today={'2026-12-01' as never}
      online
    />,
    () => t('food.goals.energy'),
  ],
  ['goals', <GoalsScreen key="t" />, () => t('food.goals.energy')],
  ['plan builder', <PlanBuilderScreen key="b" variant="slots" grid />, () => tPlan('food.plan.generate.energy')],
  [
    'recipe steps',
    <RecipeStepsEditor key="e" recipeId={'r1' as never} revision={1} />,
    () => tPrep('food.steps.text', { n: '1' }),
  ],
])('%s: free while clean, asks once typed', async (_name, ui, label) => {
  if (_name === 'plan builder') {
    mockReads.listRecipes = [];
    mockReads.listMealSlots = [{ id: 's1', label: 'Prânz', position: 1 }];
  }
  await renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
  if (_name === 'recipe steps') {
    const add = await screen.findByRole('button', { name: tPrep('food.steps.add') });
    expect(mockGuard.on).toBe(false);
    await fireEvent.press(add);
  }
  const field = (await screen.findAllByLabelText(label()))[0] as never;
  if (_name !== 'recipe steps') expect(mockGuard.on).toBe(false);
  await fireEvent.changeText(field, '12');
  expect(mockGuard.on).toBe(true);
  const action = { type: 'GO_BACK' };
  await act(async () => mockGuard.leave({ repeat: () => mockDispatch(action) }));
  expect(alert).toHaveBeenCalledTimes(1);
  expect(mockDispatch).not.toHaveBeenCalled();
  const buttons = alert.mock.calls[0]?.[2] as { style: string; onPress?: () => void }[];
  await act(async () => buttons.find((b) => b.style === 'destructive')?.onPress?.());
  expect(mockDispatch).toHaveBeenCalledWith(action);
});

it('week plan: asks once a meal was added and not saved', async () => {
  mockReads.listPlans = [];
  mockReads.listRecipes = [{ id: 'r1', name: 'Terci', items: [], portions: '2', sourceUrl: null, revision: 1 }];
  mockReads.listMealSlots = [{ id: 's1', label: 'Cină', position: 1 }];
  await renderInSession(<PlanScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
  await fireEvent.press(await screen.findByRole('button', { name: tPlan('food.plan.add') }));
  expect(mockGuard.on).toBe(false);
  await fireEvent.press(screen.getByRole('radio', { name: 'Terci' }));
  await fireEvent.press(screen.getByRole('radio', { name: 'Cină' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: t('food.weekday.1') }));
  await fireEvent.changeText(screen.getByLabelText(`${t('food.detail.portion')} (${t('food.measure.g')})`), '200');
  const adds = screen.getAllByRole('button', { name: tPlan('food.plan.add') });
  await fireEvent.press(adds[adds.length - 1] as (typeof adds)[number]);
  expect(mockGuard.on).toBe(true);
});
