// planning/test-gaps.md "Tasks 927 to 929" (leave guards beyond the recipe builder) and "UI audit B6" (keyboard chain of
// the goal form, pull to refresh on the food day and the connections).
import { t } from '@reps/i18n';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { TextInput } from 'react-native';
import { DAY, SLOTS, foodDay, ports, resetFakes, state } from './catchup-food-mocks.ts';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockConsent: Record<string, jest.Mock> = {};

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_target, name: string) => (name === 'then' ? undefined : mockConsent[name]) }),
}));

import { ConnectionsScreen } from '../../src/features/consent/ConnectionsScreen.tsx';
import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { GoalsScreen } from '../../src/features/food/GoalsScreen.tsx';
import { PersonalFoodsScreen } from '../../src/features/food/PersonalFoodsScreen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const type = async (label: string, value: string) => fireEvent.changeText(await screen.findByLabelText(label), value);
const guarded = () => state.guard?.active;

beforeEach(() => {
  resetFakes();
  for (const key of Object.keys(mockConsent)) Reflect.deleteProperty(mockConsent, key);
  ports.foodData.getGoals = jest.fn(async () => ok([]));
  ports.foodData.getFoodDay = jest.fn(async () => ok(foodDay([])));
  ports.foodData.getNutrientTargets = jest.fn(async () => ok([]));
  ports.foodData.getWaterDay = jest.fn(async () => ok({ date: DAY, entries: [], totalMl: 0 }));
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok(SLOTS));
  ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () => ok([]));
  ports.foodServings.listServings = jest.fn(async () => ok([]));
});

describe('leave guards (Tasks 927 to 929)', () => {
  it('personal foods: holds the screen once a field is typed, and not after it is emptied', async () => {
    await open(<PersonalFoodsScreen />);
    await screen.findByLabelText(t('food.personal.name'));
    expect(guarded()).toBe(false);
    await type(t('food.personal.name'), 'Iaurt');
    expect(guarded()).toBe(true);
    await type(t('food.personal.name'), '');
    expect(guarded()).toBe(false);
  });

  it('goals: holds the screen while the typed goal is not saved', async () => {
    await open(<GoalsScreen />);
    await screen.findByLabelText(t('food.goals.energy'));
    expect(guarded()).toBe(false);
    await type(t('food.goals.energy'), '2000');
    expect(guarded()).toBe(true);
  });
});

describe('the keyboard chain of the goal form (UI audit B6)', () => {
  it('"next" goes from energy to protein, carbohydrate and fat', async () => {
    await open(<GoalsScreen />);
    const labels = [
      t('food.goals.energy'),
      tAuditW4('food.goals.proteinOptional'),
      tAuditW4('food.goals.carbsOptional'),
      tAuditW4('food.goals.fatOptional'),
    ];
    await screen.findByLabelText(labels[0] as string);
    // The preset's TextInput mock shares one `focus`; the instance it was called on names the field.
    const focus = jest.spyOn(TextInput.prototype as unknown as { focus(): void }, 'focus');
    focus.mockClear();
    for (const label of labels.slice(0, 3)) await fireEvent(screen.getByLabelText(label as string), 'submitEditing');
    expect(
      focus.mock.contexts.map((field) => (field as { props: { accessibilityLabel: string } }).props.accessibilityLabel),
    ).toEqual(labels.slice(1));
  });
});

/** Runs the pull-to-refresh of the screen's scroll view. */
const pull = async () => {
  const [list] = screen.container.queryAll((node) => node.props.refreshControl !== undefined);
  expect(list).toBeTruthy();
  // Not returned: the refresh settles only after the read, which runs once this act ends.
  await act(async () => {
    void list?.props.refreshControl.props.onRefresh();
  });
};

describe('pull to refresh (UI audit B6)', () => {
  it('reads the food day again', async () => {
    await open(<FoodDayScreen date={DAY as never} onDate={jest.fn()} />);
    await waitFor(() => expect(ports.foodData.getFoodDay).toHaveBeenCalled());
    const reads = ports.foodData.getFoodDay?.mock.calls.length ?? 0;
    await pull();
    await waitFor(() => expect(ports.foodData.getFoodDay?.mock.calls.length).toBeGreaterThan(reads));
  });

  it('reads the connections again', async () => {
    mockConsent.listMyConnections = jest.fn(async () => ok([]));
    mockConsent.listPendingInvitations = jest.fn(async () => ok([]));
    await open(<ConnectionsScreen />);
    await waitFor(() => expect(mockConsent.listMyConnections).toHaveBeenCalled());
    const reads = mockConsent.listMyConnections.mock.calls.length;
    await pull();
    await waitFor(() => expect(mockConsent.listMyConnections?.mock.calls.length).toBeGreaterThan(reads));
  });
});
