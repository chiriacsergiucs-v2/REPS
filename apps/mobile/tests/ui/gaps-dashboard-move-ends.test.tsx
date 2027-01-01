// Audit batch B025 P5-40 (planning/test-gaps.md): the move buttons at the ends of the widget list stay and are disabled,
// so screen-reader focus is not lost, and follow the widget after a move.
import type { DashboardLayoutRecord } from '@reps/domain-identity';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { MORE_SPECS } from '@reps/shared/dashboard-specs-more';
import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { DashboardHost, type NativeViews } from '../../src/features/dashboard/Host.tsx';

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
jest.mock('../../src/platform/layouts.ts', () => ({
  layoutStore: { get: async () => ({ ok: true, value: null }), put: async () => undefined },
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
const mockIdentity = { getDashboardLayout: jest.fn() };
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: new Proxy({}, { get: (_t, name: string) => (mockIdentity as Record<string, unknown>)[name] }),
}));

const REGISTRY = [...WIDGET_SPECS, ...MORE_SPECS];
const TYPES = ['food_today', 'workout_start', 'water_today'];
const VIEWS: NativeViews = Object.fromEntries(
  TYPES.map((type) => [type, { title: () => type, render: () => <Text>{`body ${type}`}</Text> }]),
);
const button = (key: 'dashboard.moveUp' | 'dashboard.moveDown', widget: string) =>
  screen.getByRole('button', { name: tWidgets('dashboard.action', { action: tWidgets(key), widget }) });
const order = () => screen.getAllByRole('header').map((h) => String(h.props.children));

it('P5-40 only the first move up and the last move down are disabled, before and after a move', async () => {
  mockIdentity.getDashboardLayout.mockResolvedValue(
    ok({
      surface: 'client_home',
      layout: {
        version: 1,
        surface: 'client_home',
        widgets: TYPES.map((type) => ({ id: type, type, size: 'M', config: {} })),
      },
      revision: 1,
      updatedAt: '2026-12-08T09:00:00.000Z',
    } as unknown as DashboardLayoutRecord),
  );
  await renderInSession(
    <DashboardHost
      surface="client_home"
      accountId={ACCOUNT_ID}
      registry={REGISTRY}
      views={VIEWS}
      enabled={new Set(REGISTRY.map((spec) => spec.feature))}
      titleOf={(type) => type}
    />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );
  await waitFor(() => expect(order()).toEqual(TYPES));
  await fireEvent.press(screen.getByRole('button', { name: t('dashboard.edit') }));

  const ends = (first: string, middle: string, last: string) => {
    expect(button('dashboard.moveUp', first)).toBeDisabled();
    expect(button('dashboard.moveDown', first)).not.toBeDisabled();
    expect(button('dashboard.moveUp', middle)).not.toBeDisabled();
    expect(button('dashboard.moveDown', middle)).not.toBeDisabled();
    expect(button('dashboard.moveUp', last)).not.toBeDisabled();
    expect(button('dashboard.moveDown', last)).toBeDisabled();
  };
  ends('food_today', 'workout_start', 'water_today');
  await fireEvent.press(button('dashboard.moveUp', 'food_today'));
  await fireEvent.press(button('dashboard.moveDown', 'water_today'));
  expect(order()).toEqual(TYPES);

  await fireEvent.press(button('dashboard.moveDown', 'food_today'));
  await fireEvent.press(button('dashboard.moveDown', 'food_today'));
  ends('workout_start', 'water_today', 'food_today');
});
