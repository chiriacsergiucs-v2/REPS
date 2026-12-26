// Writes in flight: a second tap sends nothing (goal, target, trainer goal and equipment saves), an activity being saved
// cannot be replaced or cancelled, and a stale delete of a food entry reads it again.
import { t } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
  return {
    router,
    useRouter: () => router,
    usePreventRemove: jest.fn(),
    useNavigation: () => ({ dispatch: jest.fn() }),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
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
jest.mock('../../src/features/food/MealTargetsSection.tsx', () => ({ MealTargetsSection: () => null }));
const mockFood: Record<string, jest.Mock> = {};
const mockTrainer = { saveTrainerGoal: jest.fn() };
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodData: new Proxy({}, { get: (_t, name: string) => mockFood[name] }),
  foodTrainerReads: new Proxy({}, { get: (_t, name: string) => (mockTrainer as Record<string, unknown>)[name] }),
}));
const mockStrength = { saveEquipment: jest.fn() };
const mockActivity: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_t, name: string) => (mockStrength as Record<string, unknown>)[name] }),
  loadActivityServer: async () =>
    new Proxy({}, { get: (_t, name: string) => (name === 'then' ? undefined : mockActivity[name]) }),
}));

import { TrainerGoalForm } from '../../src/features/coaching/TrainerGoalForm.tsx';
import { FoodEntryDetailScreen } from '../../src/features/food/EntryDetailScreen.tsx';
import { GoalsScreen } from '../../src/features/food/GoalsScreen.tsx';
import { TargetsSection } from '../../src/features/food/TargetsSection.tsx';
import { ActivityScreen } from '../../src/features/strength/ActivityScreen.tsx';
import { PlatesPanel } from '../../src/features/strength/ExercisePanels.tsx';
import { foodEntry } from './catchup-food-mocks.ts';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
/** A write that answers only when the test says so. */
const held = () => {
  let answer: (value: unknown) => void = () => undefined;
  const mock = jest.fn(() => new Promise((resolve) => (answer = resolve)));
  return { mock, answer: (value: unknown) => act(async () => answer(value)) };
};
const button = (name: string) => screen.getByRole('button', { name });
const twice = async (name: string) => {
  await fireEvent.press(await screen.findByRole('button', { name }));
  await fireEvent.press(button(name));
};
const type = async (label: string, value: string) => fireEvent.changeText(await screen.findByLabelText(label), value);

beforeEach(() => {
  jest.clearAllMocks();
  mockFood.getGoals = jest.fn(async () => ok([]));
  mockFood.getNutrientTargets = jest.fn(async () => ok([]));
});

describe('a second tap while a save is in flight sends nothing', () => {
  const goal = async () => {
    await type(t('food.goals.energy'), '2000');
    await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
  };
  it('own goal', async () => {
    const save = held();
    mockFood.saveGoal = save.mock;
    mockFood.getNutrientTargets = jest.fn(() => new Promise(() => undefined));
    await open(<GoalsScreen />);
    await goal();
    await twice(t('food.goals.save'));
    expect(save.mock).toHaveBeenCalledTimes(1);
    await save.answer(ok({}));
    await fireEvent.press(button(t('food.goals.save')));
    expect(save.mock).toHaveBeenCalledTimes(2);
  });
  it('trainer goal', async () => {
    const save = held();
    mockTrainer.saveTrainerGoal = save.mock;
    await open(<TrainerGoalForm accountId={ACCOUNT_ID} clientId={ACCOUNT_ID} today={'2026-12-24' as never} online />);
    await goal();
    await twice(t('tfood.goal.save'));
    expect(save.mock).toHaveBeenCalledTimes(1);
    await save.answer(ok({}));
  });
  it('nutrient target', async () => {
    const save = held();
    mockFood.saveNutrientTarget = save.mock;
    await open(<TargetsSection accountId={ACCOUNT_ID} />);
    await fireEvent.press(await screen.findByRole('radio', { name: t('food.nutrient.fibre') }));
    await type(t('food.targets.amount'), '120');
    await twice(t('food.targets.add'));
    expect(save.mock).toHaveBeenCalledTimes(1);
    await save.answer(ok({}));
  });
  it('plate equipment', async () => {
    const save = held();
    mockStrength.saveEquipment = save.mock;
    await open(
      <PlatesPanel
        equipment={null}
        initialTarget={{ value: '100', unit: 'kg' }}
        onSaved={() => undefined}
        onStale={() => undefined}
        onInput={() => undefined}
        onClose={() => undefined}
      />,
    );
    await type(t('plates.bar'), '20');
    await fireEvent.press(screen.getByRole('button', { name: t('plates.addPair') }));
    await type(t('a11y.ordinalItem', { item: t('plates.pairMass'), n: '1' }), '20');
    await type(t('a11y.ordinalItem', { item: t('plates.pairCount'), n: '1' }), '2');
    await fireEvent.press(screen.getByRole('radio', { name: t('plates.collarsNo') }));
    await twice(t('plates.calculate'));
    expect(save.mock).toHaveBeenCalledTimes(1);
    await save.answer(ok({}));
  });
});

describe('an activity being saved', () => {
  it('cannot be replaced by another edit, or cancelled', async () => {
    const entry = { id: 'a1', activityDate: new Date().toISOString().slice(0, 10), kind: 'Alergare', revision: 2 };
    mockActivity.listActivities = jest.fn(async () =>
      ok([{ ...entry, durationSeconds: 1800, distanceM: null, steps: null, note: null, deletedAt: null }]),
    );
    const save = held();
    mockActivity.reviseActivity = save.mock;
    await open(<ActivityScreen />);
    const edit = new RegExp(`^${t('action.edit')}`);
    await fireEvent.press(await screen.findByRole('button', { name: edit }));
    await fireEvent.press(button(t('action.saveChanges')));
    expect(button(t('action.cancel')).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByRole('button', { name: edit }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(tActivity('activity.form.editTitle'))).toBeTruthy();
    await save.answer(err({ kind: 'unconfirmed' }));
    expect(button(t('action.cancel')).props.accessibilityState.disabled).toBe(false);
  });
});

describe('a stale delete of a food entry', () => {
  it('reads the entry again and keeps the message, so the next delete uses the new revision', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockFood.getFoodEntry = jest
      .fn()
      .mockResolvedValueOnce(ok(foodEntry({ revision: 1 })))
      .mockResolvedValue(ok(foodEntry({ revision: 2 })));
    mockFood.deleteFoodEntry = jest.fn(async () => err({ kind: 'stale_revision' }));
    await open(<FoodEntryDetailScreen entryId={'e1' as never} />);
    const remove = async () => {
      await fireEvent.press(await screen.findByRole('button', { name: t('action.delete') }));
      await act(async () => alert.mock.lastCall?.[2]?.[1]?.onPress?.());
    };
    await remove();
    await waitFor(() => expect(mockFood.getFoodEntry).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: t('action.delete') })).toBeTruthy();
    await remove();
    expect((mockFood.deleteFoodEntry as jest.Mock).mock.lastCall?.[0]).toMatchObject({ baseRevision: 2 });
  });
});
