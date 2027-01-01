// Task 760 (F-098, WCAG 2.5.7): in the Expo app a drop changes the layout as the move button does, and with reduced
// motion on the list is told not to animate. The sortable library is replaced by a view that keeps its props.
import type { DashboardLayoutRecord } from '@reps/domain-identity';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { MORE_SPECS } from '@reps/shared/dashboard-specs-more';
import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { DashboardHost, type NativeViews } from '../../src/features/dashboard/Host.tsx';

type Drop = (params: { fromIndex: number; toIndex: number }) => void;
let mockList: Record<string, unknown> = {};
jest.mock('react-native-sortables', () => {
  const { View } = jest.requireActual('react-native');
  const React = jest.requireActual('react');
  function Flex(props: Record<string, unknown>) {
    mockList = props;
    return React.createElement(View, null, props.children);
  }
  return { __esModule: true, default: { Flex, Handle: View } };
});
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
const order = () => screen.getAllByRole('header').map((h) => String(h.props.children));
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const drop = (fromIndex: number, toIndex: number) =>
  act(async () => (mockList.onDragEnd as Drop)({ fromIndex, toIndex }));

async function edit(reduce = false) {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduce);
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
}

it('a drop gives the same order and announcement as the move button', async () => {
  await edit();
  await fireEvent.press(
    screen.getByRole('button', {
      name: tWidgets('dashboard.action', { action: tWidgets('dashboard.moveDown'), widget: 'food_today' }),
    }),
  );
  const byButton = order();
  const said = announce.mock.calls.at(-1)?.[0];
  await drop(1, 0);
  expect(order()).toEqual(TYPES);
  announce.mockClear();
  await drop(0, 1);
  expect(order()).toEqual(byButton);
  expect(announce).toHaveBeenLastCalledWith(said);
});

it('a drop in the same place changes and announces nothing', async () => {
  await edit();
  announce.mockClear();
  await drop(1, 1);
  expect(order()).toEqual(TYPES);
  expect(announce).not.toHaveBeenCalled();
});

it('the drag animations are left on by default', async () => {
  await edit(false);
  expect(mockList.dropAnimationDuration).toBeUndefined();
  expect(mockList.activationAnimationDuration).toBeUndefined();
});

it('with reduced motion on, the drag neither animates, scales nor fades', async () => {
  await edit(true);
  await waitFor(() =>
    expect(mockList).toMatchObject({
      activationAnimationDuration: 0,
      dropAnimationDuration: 0,
      activeItemScale: 1,
      activeItemShadowOpacity: 0,
      inactiveItemOpacity: 1,
      itemEntering: null,
      itemExiting: null,
    }),
  );
});

it('gives the grid each card as its own draggable child', async () => {
  await edit();
  const React = jest.requireActual('react');
  // The library makes one item per direct child: a wrapper would turn all cards into one.
  expect(React.Children.count(mockList.children)).toBe(TYPES.length);
});
