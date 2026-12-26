// planning/test-gaps.md, Mobile audit second pass (A2-14): a refused goal, target or meal-slot save marks the field the
// domain names. A field's error text is read from its accessibility hint.
import { t } from '@reps/i18n';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { tMeals } from '@reps/i18n/w1food';
import { tMealTargets } from '@reps/i18n/w6food';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { SLOTS, foodDay, ports, resetFakes } from './catchup-food-mocks.ts';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockMealTargets: Record<string, jest.Mock> = {};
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
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
  foodMealTargets: new Proxy({}, { get: (_target, name: string) => mockMealTargets[name] }),
}));
jest.mock('../../src/features/feature-constants.ts', () => ({
  ...jest.requireActual('../../src/features/feature-constants.ts'),
  FEATURE_F_106: false,
}));

import { TrainerGoalForm } from '../../src/features/coaching/TrainerGoalForm.tsx';
import { GoalsScreen } from '../../src/features/food/GoalsScreen.tsx';
import { MealSlotsSection } from '../../src/features/food/MealSlotsSection.tsx';
import { MealTargetsSection } from '../../src/features/food/MealTargetsSection.tsx';
import { TargetsSection } from '../../src/features/food/TargetsSection.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const type = async (label: string, value: string) =>
  fireEvent.changeText(await screen.findByLabelText(label), value);
const field = (label: string) => screen.getByLabelText(label);
const refused = (field_: string) => err({ kind: 'invalid', field: field_, code: 'required' });

beforeEach(() => {
  resetFakes();
  ports.foodData.getGoals = jest.fn(async () => ok([]));
  ports.foodData.getNutrientTargets = jest.fn(async () => ok([]));
  ports.foodData.getFoodDay = jest.fn(async () => ok(foodDay([])));
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok(SLOTS));
  mockMealTargets.getMealTargets = jest.fn(async () => ok([]));
});

describe('a refused goal save', () => {
  const fill = async () => {
    await type(t('food.goals.energy'), '2000');
    await fireEvent.press(screen.getByRole('radio', { name: t('food.unit.kcal') }));
  };

  it('marks the macro the server names, and no other', async () => {
    ports.foodData.saveGoal = jest.fn(async () => refused('proteinG'));
    await open(<GoalsScreen />);
    await fill();
    await press(t('food.goals.save'));
    expect(await screen.findByText(t('food.goals.invalid'))).toBeTruthy();
    expect(field(tAuditW4('food.goals.proteinOptional'))).toHaveProp('accessibilityHint', tAuditW4('form.zeroOrMore'));
    expect(field(tAuditW4('food.goals.fatOptional')).props.accessibilityHint).toBeUndefined();
    expect(field(t('food.goals.energy')).props.accessibilityHint).toBeUndefined();
  });

  it('marks the start date the server names', async () => {
    ports.foodData.saveGoal = jest.fn(async () => refused('effectiveFrom'));
    await open(<GoalsScreen />);
    await fill();
    await press(t('food.goals.save'));
    await screen.findByText(t('food.goals.invalid'));
    // The goal form's date field comes before the targets form's one of the same label.
    expect(screen.getAllByRole('button', { name: t('food.goals.from') })[0]).toHaveProp(
      'accessibilityHint',
      tAuditW4('form.dateNeeded'),
    );
  });

  it('marks the field on the trainer goal form too', async () => {
    ports.foodTrainerReads.saveTrainerGoal = jest.fn(async () => refused('fatG'));
    await open(
      <TrainerGoalForm accountId={ACCOUNT_ID} clientId={ACCOUNT_ID} today={'2026-12-10' as never} online />,
    );
    await fill();
    await press(t('tfood.goal.save'));
    await waitFor(() =>
      expect(field(tAuditW4('food.goals.fatOptional'))).toHaveProp('accessibilityHint', tAuditW4('form.zeroOrMore')),
    );
  });
});

describe('a refused target save', () => {
  it('marks the amount the server names on the nutrient target form', async () => {
    ports.foodData.saveNutrientTarget = jest.fn(async () => refused('amount'));
    await open(<TargetsSection accountId={ACCOUNT_ID} />);
    await fireEvent.press(await screen.findByRole('radio', { name: t('food.nutrient.water') }));
    await type(t('food.targets.amount'), '2000');
    await press(t('food.targets.add'));
    await waitFor(() =>
      expect(field(t('food.targets.amount'))).toHaveProp('accessibilityHint', tAuditW4('form.positive')),
    );
    expect(ports.foodData.saveNutrientTarget).toHaveBeenCalledTimes(1);
  });

  it('marks the amount the server names on the meal target form', async () => {
    mockMealTargets.setMealTarget = jest.fn(async () => refused('fatG'));
    await open(<MealTargetsSection accountId={ACCOUNT_ID} />);
    await fireEvent.press(await screen.findByRole('radio', { name: SLOTS[0]?.label as string }));
    await type(tMealTargets('food.mealTargets.energy'), '700');
    await press(tMealTargets('food.mealTargets.save'));
    expect(await screen.findByText(tMealTargets('food.mealTargets.invalid'))).toBeTruthy();
    expect(field(tAuditW4('food.goals.fatOptional'))).toHaveProp('accessibilityHint', tAuditW4('form.zeroOrMore'));
    expect(field(tMealTargets('food.mealTargets.energy')).props.accessibilityHint).toBeUndefined();
  });
});

describe('a refused meal-slot save', () => {
  it('marks the meal name the server points at', async () => {
    ports.foodMealSlots.saveMealSlots = jest.fn(async () => err({ kind: 'invalid', index: 1, code: 'too_long' }));
    await open(<MealSlotsSection accountId={ACCOUNT_ID} online reloadKey={0} onSlots={jest.fn()} />);
    await press(tMeals('food.meals.rename'));
    await press(tMeals('food.meals.renameSave'));
    await waitFor(() =>
      expect(field(tMeals('food.meals.renameField', { n: '2' }))).toHaveProp(
        'accessibilityHint',
        tMeals('food.meals.renameTooLong'),
      ),
    );
    expect(field(tMeals('food.meals.renameField', { n: '1' })).props.accessibilityHint).toBeUndefined();
  });
});
