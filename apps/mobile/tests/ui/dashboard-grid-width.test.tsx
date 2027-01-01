// Task 1016: react-native-sortables wraps every card in a cell that sizes itself to its content, so a percentage width
// inside it cannot resolve against the grid and each card landed on its own line on Android. The cards therefore take
// pixel widths from the measured grid: S half (two side by side, as the web's 2-column grid), M and L all of it.
import { t } from '@reps/i18n';
import type { DashboardLayout } from '@reps/shared/dashboard';
import { MORE_SPECS } from '@reps/shared/dashboard-specs-more';
import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { fireEvent, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet, Text } from 'react-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => ({
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
const mockLayout: DashboardLayout = {
  version: 1,
  surface: 'client_home',
  widgets: [
    { id: 'food_today', type: 'food_today', size: 'M', config: {} },
    { id: 'workout_start', type: 'workout_start', size: 'M', config: {} },
    { id: 'fasting', type: 'fasting', size: 'S', config: {} },
    { id: 'water_today', type: 'water_today', size: 'S', config: {} },
  ],
};
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: {
    getDashboardLayout: async () => ({
      ok: true,
      value: {
        surface: 'client_home',
        layout: mockLayout,
        revision: 1,
        updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
      },
    }),
  },
}));

import { DashboardHost, type NativeViews } from '../../src/features/dashboard/Host.tsx';

const REGISTRY = [...WIDGET_SPECS, ...MORE_SPECS];
const VIEWS: NativeViews = Object.fromEntries(
  mockLayout.widgets.map(({ type }) => [type, { title: () => type, render: () => <Text>{type}</Text> }]),
);

const widths = () =>
  screen.getAllByTestId('dashboard-widget').map((card) => StyleSheet.flatten(card.props.style).width);

// Jest's default font scale is 2, at which a small card takes the whole row on purpose.
beforeEach(() => Dimensions.set({ window: { ...Dimensions.get('window'), fontScale: 1 } }));

it('gives each card a pixel width from the measured grid: two small cards share a row', async () => {
  await renderInSession(
    <DashboardHost
      surface="client_home"
      accountId={ACCOUNT_ID as AccountId}
      registry={REGISTRY}
      views={VIEWS}
      enabled={new Set(REGISTRY.map((spec) => spec.feature))}
      titleOf={(type) => type}
    />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );
  await screen.findAllByText('fasting');
  expect(screen.getByRole('button', { name: t('dashboard.edit') })).toBeTruthy();

  await fireEvent(screen.getByTestId('dashboard-grid'), 'layout', { nativeEvent: { layout: { width: 361 } } });

  const gap = 8;
  const [full, , first, second] = widths() as number[];
  expect(full).toBe(361);
  expect(first).toBe(second);
  expect((first as number) * 2 + gap).toBeLessThanOrEqual(361);
  expect((first as number) * 2 + gap).toBeGreaterThan(359);
});
