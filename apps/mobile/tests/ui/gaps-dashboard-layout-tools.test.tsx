// Task 913 (planning/test-gaps.md, Expo): the layout tools of edit mode (undo and redo, named layouts, file export and
// import; a too large or foreign file is refused). The identity port and the file door are fakes.
import type { NamedLayout } from '@reps/domain-identity';
import { t } from '@reps/i18n';
import { tWidgets, type WidgetsKey } from '@reps/i18n/widgets';
import type { DashboardLayout } from '@reps/shared/dashboard';
import { exportLayout, MAX_IMPORT_BYTES } from '@reps/shared/dashboard-file';
import { MORE_SPECS } from '@reps/shared/dashboard-specs-more';
import { WIDGET_SPECS } from '@reps/shared/dashboard-specs';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Text } from 'react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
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
const mockFiles = { pickJsonFile: jest.fn(), shareCsvFile: jest.fn() };
jest.mock('../../src/platform/files.ts', () => ({
  pickJsonFile: (max: number) => mockFiles.pickJsonFile(max),
  shareCsvFile: (file: unknown) => mockFiles.shareCsvFile(file),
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
const mockIdentity = {
  getDashboardLayout: jest.fn(),
  setDashboardLayout: jest.fn(),
  listNamedLayouts: jest.fn(),
  saveNamedLayout: jest.fn(),
  deleteNamedLayout: jest.fn(),
};
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: new Proxy({}, { get: (_t, name: string) => (mockIdentity as Record<string, unknown>)[name] }),
}));

const REGISTRY = [...WIDGET_SPECS, ...MORE_SPECS];
const VIEWS: NativeViews = Object.fromEntries(
  ['food_today', 'workout_start', 'water_today'].map((type) => [
    type,
    { title: () => type, render: () => <Text>{`body ${type}`}</Text> },
  ]),
);
const layout = (...types: string[]): DashboardLayout => ({
  version: 1,
  surface: 'client_home',
  widgets: types.map((type) => ({ id: type, type, size: 'M', config: {} })),
});
const SAVED = {
  id: '44444444-4444-4444-8444-444444444444',
  name: 'Seara',
  revision: 3,
  layout: layout('water_today', 'workout_start', 'food_today'),
} as unknown as NamedLayout;
const DEFAULT = ['food_today', 'workout_start'];

const order = () =>
  screen
    .getAllByRole('header')
    .map((h) => String(h.props.children))
    .filter((title) => title in VIEWS);
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const button = (key: WidgetsKey) => screen.getByRole('button', { name: tWidgets(key) });
const named = (key: WidgetsKey) => tWidgets('dashboard.action', { action: tWidgets(key), widget: 'Seara' });
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');

async function edit() {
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
  await press(t('dashboard.edit'));
}
const openTools = async () => {
  await edit();
  await press(tWidgets('dashboard.layouts'));
};
const typeName = (value: string) =>
  fireEvent.changeText(screen.getByLabelText(tWidgets('dashboard.layouts.name')), value);
// A retryable save or delete takes its id from the pending store (ADR-010), not from the mocked platform door.
const command = { operationId: expect.stringMatching(/^[0-9a-f-]{36}$/), accountId: ACCOUNT_ID };

beforeEach(() => {
  jest.clearAllMocks();
  mockIdentity.getDashboardLayout.mockResolvedValue(ok(null));
  mockIdentity.listNamedLayouts.mockResolvedValue(ok([SAVED]));
  mockIdentity.saveNamedLayout.mockImplementation(async (input: { name: string }) =>
    ok({ ...SAVED, name: input.name }),
  );
  mockIdentity.deleteNamedLayout.mockResolvedValue(ok(null));
  mockFiles.pickJsonFile.mockResolvedValue(null);
  mockFiles.shareCsvFile.mockResolvedValue(true);
});

describe('undo and redo', () => {
  it('are unavailable until a change, then take it back and put it again', async () => {
    await edit();
    expect(button('dashboard.undo')).toBeDisabled();
    expect(button('dashboard.redo')).toBeDisabled();
    await press(tWidgets('dashboard.action', { action: tWidgets('dashboard.moveDown'), widget: 'food_today' }));
    expect(order()).toEqual(['workout_start', 'food_today']);
    await fireEvent.press(button('dashboard.undo'));
    expect(order()).toEqual(DEFAULT);
    expect(button('dashboard.undo')).toBeDisabled();
    await fireEvent.press(button('dashboard.redo'));
    expect(order()).toEqual(['workout_start', 'food_today']);
    expect(button('dashboard.redo')).toBeDisabled();
  });
});

describe('named layouts', () => {
  it('lists none with a sentence, and saves the draft under the typed name', async () => {
    mockIdentity.listNamedLayouts.mockResolvedValue(ok([]));
    await openTools();
    expect(await screen.findByText(tWidgets('dashboard.layouts.empty'))).toBeTruthy();
    await typeName('Dimineața');
    await press(tWidgets('dashboard.layouts.save'));
    await waitFor(() => expect(mockIdentity.saveNamedLayout).toHaveBeenCalledTimes(1));
    const [input, opts] = mockIdentity.saveNamedLayout.mock.calls[0] as [
      { name: string; id: null; baseRevision: null; layout: DashboardLayout; surface: string },
      unknown,
    ];
    expect(input).toMatchObject({ surface: 'client_home', name: 'Dimineața', id: null, baseRevision: null });
    expect(input.layout.widgets.map((w) => w.type)).toEqual(DEFAULT);
    expect(opts).toEqual(command);
    expect(announce).toHaveBeenLastCalledWith(tWidgets('dashboard.layouts.saved', { name: 'Dimineața' }));
  });

  it('a used layout becomes the draft, the sheet closes and undo takes it back', async () => {
    await openTools();
    await press(named('dashboard.layouts.use'));
    await waitFor(() => expect(order()).toEqual(['water_today', 'workout_start', 'food_today']));
    expect(screen.queryByRole('button', { name: tWidgets('dashboard.file.export') })).toBeNull();
    expect(announce).toHaveBeenLastCalledWith(tWidgets('dashboard.layouts.used', { name: 'Seara' }));
    await fireEvent.press(button('dashboard.undo'));
    expect(order()).toEqual(DEFAULT);
    expect(mockIdentity.setDashboardLayout).not.toHaveBeenCalled();
  });

  it('update writes the draft over it, rename keeps its widgets, duplicate makes a copy', async () => {
    await openTools();
    await press(named('dashboard.layouts.update'));
    await waitFor(() => expect(mockIdentity.saveNamedLayout).toHaveBeenCalledTimes(1));
    expect(mockIdentity.saveNamedLayout.mock.calls[0]?.[0]).toMatchObject({
      id: SAVED.id,
      baseRevision: 3,
      name: 'Seara',
      layout: { widgets: [{ type: 'food_today' }, { type: 'workout_start' }] },
    });

    await press(named('dashboard.layouts.rename'));
    await typeName('Noaptea');
    await press(tWidgets('dashboard.layouts.saveName'));
    await waitFor(() => expect(mockIdentity.saveNamedLayout).toHaveBeenCalledTimes(2));
    expect(mockIdentity.saveNamedLayout.mock.calls[1]?.[0]).toMatchObject({
      id: SAVED.id,
      baseRevision: 3,
      name: 'Noaptea',
      layout: SAVED.layout,
    });

    await press(named('dashboard.layouts.duplicate'));
    await waitFor(() => expect(mockIdentity.saveNamedLayout).toHaveBeenCalledTimes(3));
    expect(mockIdentity.saveNamedLayout.mock.calls[2]?.[0]).toMatchObject({
      id: null,
      name: tWidgets('dashboard.layouts.copy', { name: 'Seara' }),
      layout: SAVED.layout,
    });
  });

  it('delete asks first: keep sends nothing, confirm removes it', async () => {
    await openTools();
    await press(named('dashboard.layouts.delete'));
    await press(tWidgets('dashboard.layouts.keep'));
    expect(mockIdentity.deleteNamedLayout).not.toHaveBeenCalled();
    await press(named('dashboard.layouts.delete'));
    await press(named('dashboard.layouts.confirmDelete'));
    await waitFor(() => expect(mockIdentity.deleteNamedLayout).toHaveBeenCalledWith({ id: SAVED.id }, command));
    expect(announce).toHaveBeenLastCalledWith(tWidgets('dashboard.layouts.deleted', { name: 'Seara' }));
  });

  it('a refused save says why', async () => {
    mockIdentity.saveNamedLayout.mockResolvedValue(err({ kind: 'invalid', code: 'duplicate' }));
    await openTools();
    await typeName('Seara');
    await press(tWidgets('dashboard.layouts.save'));
    expect(await screen.findByText(tWidgets('dashboard.layouts.error.duplicate'))).toBeTruthy();
  });
});

describe('layout files', () => {
  const file = (types: string[]) => ({ text: exportLayout(layout(...types), REGISTRY).text });

  it('export hands the draft to the share sheet as a .json file', async () => {
    await openTools();
    await press(tWidgets('dashboard.file.export'));
    await waitFor(() => expect(mockFiles.shareCsvFile).toHaveBeenCalledTimes(1));
    expect(mockFiles.shareCsvFile).toHaveBeenCalledWith({
      fileName: 'reps-aranjament.json',
      text: exportLayout(layout(...DEFAULT), REGISTRY).text,
    });
  });

  it('a share that cannot open is said', async () => {
    mockFiles.shareCsvFile.mockResolvedValue(false);
    await openTools();
    await press(tWidgets('dashboard.file.export'));
    expect(await screen.findByText(tWidgets('dashboard.layouts.error.other'))).toBeTruthy();
  });

  it('an imported file becomes the draft and the sheet closes', async () => {
    mockFiles.pickJsonFile.mockResolvedValue(file(['water_today', 'workout_start']));
    await openTools();
    await press(tWidgets('dashboard.file.import'));
    await waitFor(() => expect(order()).toEqual(['water_today', 'workout_start']));
    expect(mockFiles.pickJsonFile).toHaveBeenCalledWith(MAX_IMPORT_BYTES);
    expect(announce).toHaveBeenLastCalledWith(tWidgets('dashboard.file.imported'));
    expect(screen.queryByRole('button', { name: tWidgets('dashboard.file.import') })).toBeNull();
  });

  const OTHER_SURFACE = { text: exportLayout({ ...layout(), surface: 'trainer_home' }, REGISTRY).text };
  const NOT_ALLOWED = { text: exportLayout(layout('nope'), REGISTRY).text };

  it.each([
    ['too large', 'too_large', 'dashboard.file.tooLarge'],
    ['unreadable', 'unreadable', 'dashboard.file.notALayout'],
    ['foreign', { text: '{"a":1}' }, 'dashboard.file.notALayout'],
    ['for another surface', OTHER_SURFACE, 'dashboard.file.wrongSurface'],
    ['with a widget that is not allowed', NOT_ALLOWED, 'dashboard.file.refused'],
  ] as const)('a file that is %s is refused and the draft stays', async (_name, picked, key) => {
    mockFiles.pickJsonFile.mockResolvedValue(picked);
    await openTools();
    await press(tWidgets('dashboard.file.import'));
    expect(await screen.findByText(tWidgets(key))).toBeTruthy();
    expect(order()).toEqual(DEFAULT);
  });

  it('a cancelled pick changes and says nothing', async () => {
    await openTools();
    await press(tWidgets('dashboard.file.import'));
    await waitFor(() => expect(mockFiles.pickJsonFile).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(order()).toEqual(DEFAULT);
  });
});
