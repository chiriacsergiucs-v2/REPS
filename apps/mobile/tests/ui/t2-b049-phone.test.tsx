// planning/test-gaps.md audit batch B049, phone part (P6-20): the personal foods list is drawn a window at a time, and a
// value typed in the form stays while the list is scrolled.
import { t } from '@reps/i18n';
import { fireEvent, screen } from '@testing-library/react-native';
import { ports, resetFakes } from './catchup-food-mocks.ts';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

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

import { PersonalFoodsScreen } from '../../src/features/food/PersonalFoodsScreen.tsx';

const FOODS = Array.from({ length: 200 }, (_, i) => ({
  id: `f${i}`,
  name: `Aliment ${i}`,
  basis: 'per_100_g',
  energyUnit: 'kcal',
  energyValue: '100',
}));

beforeEach(() => {
  resetFakes();
  ports.foodPersonalFoods.listPersonalFoods = jest.fn(async () => ok(FOODS));
  ports.foodServings.listServings = jest.fn(async () => ok([]));
});

describe('personal foods on the phone', () => {
  it('draws only a window of a long list and keeps a typed value through a scroll', async () => {
    await renderInSession(<PersonalFoodsScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
    expect(await screen.findByText('Aliment 0')).toBeTruthy();
    expect(screen.queryByText('Aliment 199')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText(t('food.personal.name')), 'Brânză');
    await fireEvent.scroll(screen.getByText('Aliment 0'), {
      nativeEvent: {
        contentOffset: { x: 0, y: 4000 },
        contentSize: { width: 360, height: 20000 },
        layoutMeasurement: { width: 360, height: 800 },
      },
    });
    expect(screen.getByLabelText(t('food.personal.name')).props.value).toBe('Brânză');
  });
});
