// Imported first: the kit reads the platform when its modules load.
import './gaps2-android.ts';
// planning/test-gaps.md "Audit batch B039" (P5-90): the dashboard's drag handle is at least 48dp on Android.
import type { DashboardLayoutRecord } from '@reps/domain-identity';
import { t } from '@reps/i18n';
import type { DashboardLayout } from '@reps/shared/dashboard';
import { MORE_SPECS } from '@reps/shared/dashboard-specs-more';
import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { MIN_TARGET } from '@reps/ui-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
// The host reads the layout again when its screen comes back (L-76); there is no navigator here.
jest.mock('expo-router', () => ({
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
const mockIdentity = { getDashboardLayout: jest.fn(), setDashboardLayout: jest.fn() };
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: new Proxy({}, { get: (_target, name: string) => (mockIdentity as Record<string, unknown>)[name] }),
}));

import { DashboardHost, type NativeViews } from '../../src/features/dashboard/Host.tsx';

const REGISTRY = [...WIDGET_SPECS, ...MORE_SPECS];
const ENABLED = new Set(REGISTRY.map((spec) => spec.feature));
const FOOD = t('journal.food.heading');
const WORKOUT = t('journal.workout.heading');
const TITLES: Record<string, string> = { food_today: FOOD, workout_start: WORKOUT };
const titleOf = (type: string) => TITLES[type] ?? t('dashboard.unknownWidget');
/** The app draws only these two; every other type of the registry is a type "the app cannot draw". */
const VIEWS: NativeViews = {
  food_today: { title: () => FOOD, render: () => <Text>mâncare</Text> },
  workout_start: { title: () => WORKOUT, render: () => <Text>antrenament</Text> },
};

const record = (revision: number, value: DashboardLayout): DashboardLayoutRecord => ({
  surface: 'client_home',
  layout: value,
  revision,
  updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
});

const open = () =>
  renderInSession(
    <DashboardHost
      surface="client_home"
      accountId={ACCOUNT_ID as AccountId}
      registry={REGISTRY}
      views={VIEWS}
      enabled={ENABLED}
      titleOf={titleOf}
    />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );

beforeEach(() => {
  jest.clearAllMocks();
  mockOnline = true;
  mockIdentity.getDashboardLayout.mockImplementation(async () => ok(null));
  mockIdentity.setDashboardLayout.mockImplementation(async (input: { layout: DashboardLayout }) =>
    ok(record(1, input.layout)),
  );
});

it('draws the drag handle at least 48dp on Android', async () => {
  await open();
  await fireEvent.press(await screen.findByRole('button', { name: t('dashboard.edit') }));
  const [handle] = screen.getAllByTestId('dashboard-drag-handle', { includeHiddenElements: true });
  const style = StyleSheet.flatten(handle?.props.style as never) as { width: number; height: number };
  expect(style).toMatchObject({ width: MIN_TARGET, height: MIN_TARGET });
  expect(MIN_TARGET).toBe(48);
});
