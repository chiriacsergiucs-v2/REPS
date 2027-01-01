// Test catch-up (planning/test-gaps.md): Task 786 (dashboard widgets re-read on focus), Task 791 (the mobile hook does not
// loop with an unstable enabled set), audit L-76 (layout read again on refocus, an open edit untouched), L-51 (the add
// sheet's close button). The controller's own clauses are covered by tests/domains/identity/dashboard-controller.test.ts.
import type { DashboardLayoutRecord } from '@reps/domain-identity';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import type { DashboardLayout } from '@reps/shared/dashboard';
import { MORE_SPECS } from '@reps/shared/dashboard-specs-more';
import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';
import type { Instant } from '@reps/shared/time';
import { fireEvent, renderHook, screen, waitFor, act } from '@testing-library/react-native';
import { Text } from 'react-native';
import { refocus } from './catchup-app-focus.ts';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  useRouter: () => ({ push: jest.fn() }),
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: jest.fn(),
  useFocusEffect: (effect: () => undefined) => jest.requireActual('./catchup-app-focus.ts').useFocusEffect(effect),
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
const mockConsent = { listMyConnections: jest.fn(), listPendingInvitations: jest.fn() };
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: new Proxy({}, { get: (_t, name: string) => (mockConsent as Record<string, unknown>)[name] }),
}));
const mockFood = { getFoodDay: jest.fn(), getGoals: jest.fn(async () => ({ ok: true, value: [] })) };
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodData: new Proxy({}, { get: (_t, name: string) => (mockFood as Record<string, unknown>)[name] }),
}));

import { DashboardHost, type NativeViews } from '../../src/features/dashboard/Host.tsx';
import { useDashboard } from '../../src/features/dashboard/useDashboard.ts';
import { CLIENT_HOME_VIEWS, TRAINER_HOME_VIEWS } from '../../src/features/dashboard/views.tsx';

const REGISTRY = [...WIDGET_SPECS, ...MORE_SPECS];
const ENABLED = new Set(REGISTRY.map((spec) => spec.feature));
const titleOf = (type: string) => type;
const VIEWS: NativeViews = {
  food_today: { title: () => 'food_today', render: () => <Text>mâncare</Text> },
  workout_start: { title: () => 'workout_start', render: () => <Text>antrenament</Text> },
};
const layout = (...types: string[]): DashboardLayout => ({
  version: 1,
  surface: 'client_home',
  widgets: types.map((type) => ({ id: type, type, size: 'M', config: {} })),
});
const record = (revision: number, value: DashboardLayout): DashboardLayoutRecord => ({
  surface: 'client_home',
  layout: value,
  revision,
  updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
});
const identity = (extra: Record<string, unknown>) =>
  fakeIdentity({ restoreSession: async () => ok(session), ...extra });
const host = (registry = REGISTRY) => (
  <DashboardHost
    surface="client_home"
    accountId={ACCOUNT_ID}
    registry={registry}
    views={VIEWS}
    enabled={ENABLED}
    titleOf={titleOf}
  />
);
const mockIdentity = { getDashboardLayout: jest.fn(), setDashboardLayout: jest.fn() };
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: new Proxy({}, { get: (_t, name: string) => (mockIdentity as Record<string, unknown>)[name] }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockConsent.listMyConnections.mockResolvedValue(ok([]));
  mockConsent.listPendingInvitations.mockResolvedValue(ok([]));
  mockFood.getFoodDay.mockResolvedValue(ok({ entries: [], totals: { journalDate: '2026-12-22', lines: [] } }));
  mockIdentity.getDashboardLayout.mockResolvedValue(ok(null));
});

describe('dashboard widgets read again on focus', () => {
  const open = (node: React.ReactNode) => renderInSession(<>{node}</>, identity({}));
  it.each([
    ['food today', () => CLIENT_HOME_VIEWS.food_today, () => mockFood.getFoodDay],
    ['my clients', () => TRAINER_HOME_VIEWS.my_clients, () => mockConsent.listMyConnections],
    ['pending invitations', () => TRAINER_HOME_VIEWS.pending_invitations, () => mockConsent.listPendingInvitations],
  ])('%s', async (_name, view, read) => {
    const found = view();
    expect(found).toBeDefined();
    await open(found?.render({ id: 'w', type: 'w', size: 'M', config: {} }));
    await waitFor(() => expect(read()).toHaveBeenCalledTimes(1));
    await refocus();
    expect(read()).toHaveBeenCalledTimes(2);
  });
});

describe('layout saved elsewhere', () => {
  const titles = () => screen.getAllByRole('header').map((h) => String(h.props.children));
  it('shows on return, and an open edit is left untouched', async () => {
    mockIdentity.getDashboardLayout.mockResolvedValue(ok(record(1, layout('food_today', 'workout_start'))));
    await renderInSession(host(), identity({}));
    await waitFor(() => expect(titles()).toEqual(['food_today', 'workout_start']));
    mockIdentity.getDashboardLayout.mockResolvedValue(ok(record(2, layout('workout_start', 'food_today'))));
    await refocus();
    await waitFor(() => expect(titles()).toEqual(['workout_start', 'food_today']));
    await fireEvent.press(screen.getByRole('button', { name: t('dashboard.edit') }));
    const reads = mockIdentity.getDashboardLayout.mock.calls.length;
    mockIdentity.getDashboardLayout.mockResolvedValue(ok(record(3, layout('food_today', 'workout_start'))));
    await refocus();
    expect(mockIdentity.getDashboardLayout).toHaveBeenCalledTimes(reads);
    expect(titles()).toEqual(['workout_start', 'food_today']);
  });

  it('the add sheet closes on its close button', async () => {
    await renderInSession(host(), identity({}));
    await fireEvent.press(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('dashboard.add') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.close') }));
    expect(screen.queryByRole('button', { name: t('action.close') })).toBeNull();
  });
});

describe('the hook with an unstable enabled set', () => {
  it('reads once per render at most and settles instead of looping', async () => {
    mockIdentity.getDashboardLayout.mockResolvedValue(ok(record(1, layout('workout_start', 'food_today'))));
    let renders = 0;
    const { result } = await renderHook(() => {
      renders += 1;
      return useDashboard({
        surface: 'client_home',
        accountId: ACCOUNT_ID,
        identity: mockIdentity as never,
        registry: REGISTRY,
        known: REGISTRY,
        enabled: new Set(ENABLED),
        titleOf,
      });
    });
    await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(result.current.layout.widgets.map((w) => w.type)).toEqual(['workout_start', 'food_today']);
    const settled = renders;
    const reads = mockIdentity.getDashboardLayout.mock.calls.length;
    await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(renders).toBe(settled);
    expect(mockIdentity.getDashboardLayout).toHaveBeenCalledTimes(reads);
    expect(renders).toBeLessThan(6);
  });
});
