// Test catch-up (planning/test-gaps.md): Task 900 (imported activities), Task 820 (kit ChoiceGroup in the wizard), Task 783
// (a cut exercise list), W4 L-30, L-31 (step redirect on focus, virtualized preview), L-79 (cancel from a later step) and
// L-53 (Back).
import {
  adoptAccount,
  keepSentImport,
  resetWizard,
  sentImportFor,
  updateWizard,
  wizardState,
} from '@reps/domain-transfer';
import { t } from '@reps/i18n';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { refocus, setFocused } from './catchup-app-focus.ts';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockOnline = true;
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace, canGoBack: () => true }),
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  Redirect: () => null,
  useNavigation: () => ({ dispatch: jest.fn() }),
  usePreventRemove: () => undefined,
  useFocusEffect: (effect: () => undefined) => jest.requireActual('./catchup-app-focus.ts').useFocusEffect(effect),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/files.ts', () => ({ pickCsvFile: jest.fn(), shareCsvFile: jest.fn() }));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
const mockTransfer: Record<string, jest.Mock> = {};
const mockActivity: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  transferData: new Proxy({}, { get: (_t, name: string) => (mockTransfer[name] ??= jest.fn(mockOffline)) }),
  // Step 1 lists past imports under the form; none here, so its own retry is not drawn.
  importHistory: { listImports: async () => ({ ok: true, value: [] }) },
  activityData: new Proxy({}, { get: (_t, name: string) => (mockActivity[name] ??= jest.fn(mockOffline)) }),
}));

import { ActivitySourceScreen } from '../../src/features/transfer/activity-source-screen.tsx';
import { ColumnsScreen } from '../../src/features/transfer/columns-screen.tsx';
import { ExercisesScreen } from '../../src/features/transfer/exercises-screen.tsx';
import { ExportScreen } from '../../src/features/transfer/export-screen.tsx';
import { FileScreen } from '../../src/features/transfer/file-screen.tsx';
import { PreviewScreen } from '../../src/features/transfer/preview-screen.tsx';
import { ResultScreen } from '../../src/features/transfer/result-screen.tsx';

const FORMAT = { delimiter: 'semicolon', dateOrder: 'dmy', decimalMark: 'point', headerRow: true };
const MAPPED = {
  date: 0,
  exercise: 1,
  load: 2,
  reps: 3,
  unitSource: 'column',
  unitColumn: 4,
  unitFixed: null,
  setOrder: null,
  session: null,
};
const READY = { mapping: MAPPED, loadReading: { kind: 'total', bar: '', collars: '' } };
const csv = (rows: number) =>
  `Data;Exercitiu;Greutate;Rep;Unitate\n${Array.from({ length: rows }, (_, i) => `10.12.2026;Genuflexiuni;${i + 1};5;kg\n`).join('')}`;
const seed = (rows: number, extra: Record<string, unknown> = {}) => {
  adoptAccount(ACCOUNT_ID);
  const file = { name: 'x.csv', text: csv(rows), fingerprint: 'f'.repeat(64) };
  updateWizard({ file, format: FORMAT, ...extra } as never);
};
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const radio = (name: string) => screen.getByRole('radio', { name });

beforeEach(async () => {
  // An earlier test's unmounted screen drops the wizard state one tick later: let that happen before seeding.
  await new Promise((resolve) => setTimeout(resolve, 5));
  jest.clearAllMocks();
  mockOnline = true;
  setFocused(true);
  resetWizard();
  for (const store of [mockTransfer, mockActivity])
    for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
  mockTransfer.readImportDraft = jest.fn(async () => ok(null));
  mockTransfer.saveImportDraft = jest.fn(async () => ok(undefined));
  mockTransfer.discardImportDraft = jest.fn(async () => ok(undefined));
  mockTransfer.listExercises = jest.fn(async () => ok([]));
  mockTransfer.listSessions = jest.fn(async () => ok([]));
  mockTransfer.getImportCandidates = jest.fn(async () => ok({ importedFingerprints: [], loggedOn: [] }));
});

const activity = (id: string, source: string, startedAt: string) => ({
  id,
  source,
  sourceRef: id,
  startedAt,
  durationSeconds: 600,
  distanceM: null,
  energyKcal: null,
});
const LIST = [
  activity('a1', 'garmin', '2026-12-01T08:00:00.000Z'),
  activity('a2', 'polar_electro', '2026-12-10T08:00:00.000Z'),
  activity('a3', 'garmin', '2026-12-05T08:00:00.000Z'),
];

describe('imported activities', () => {
  const show = () => {
    mockActivity.listActivities = jest.fn(async () => ok(LIST));
    mockActivity.listPreferences = jest.fn(async () => ok([{ activityKind: 'all', preferredSource: 'garmin' }]));
    return open(<ActivitySourceScreen />);
  };

  it('lists the preferred source first, each group newest first', async () => {
    await show();
    await screen.findByText(t('activitySource.list.caption'));
    const lines = screen.getAllByText(/^(Garmin|Polar) · /).map((n) => String(n.props.children));
    expect(lines.map((line) => line.split(' · ')[0])).toEqual(['Garmin', 'Garmin', 'Polar']);
    const titles = screen.getAllByText(/dec\. 2026/).map((n) => String(n.props.children));
    expect(titles[0]).toMatch(/^5 /);
    expect(titles[1]).toMatch(/^1 /);
  });

  it('sends one command for a chosen source and reads the list again', async () => {
    mockActivity.setPreference = jest.fn(async () => ok(undefined));
    await show();
    await fireEvent.press(await screen.findByRole('radio', { name: 'Polar' }));
    expect(mockActivity.setPreference).toHaveBeenCalledTimes(1);
    expect(mockActivity.setPreference).toHaveBeenCalledWith(
      { activityKind: 'all', preferredSource: 'polar_electro' },
      expect.objectContaining({ accountId: ACCOUNT_ID }),
    );
    expect(await screen.findByText(t('activitySource.source.saved'))).toBeTruthy();
    expect(mockActivity.listActivities).toHaveBeenCalledTimes(2);
  });

  it('says a failed save failed and does not read again', async () => {
    mockActivity.setPreference = jest.fn(async () => err({ kind: 'unconfirmed' }));
    await show();
    await fireEvent.press(await screen.findByRole('radio', { name: 'Polar' }));
    expect(await screen.findByText(t('activitySource.source.failed'))).toBeTruthy();
    expect(mockActivity.listActivities).toHaveBeenCalledTimes(1);
  });

  it('disables the choice offline and says why', async () => {
    mockOnline = false;
    mockActivity.setPreference = jest.fn();
    await show();
    await fireEvent.press(await screen.findByRole('radio', { name: 'Polar' }));
    expect(mockActivity.setPreference).not.toHaveBeenCalled();
    expect(screen.getByText(t('activitySource.source.needsOnline'))).toBeTruthy();
  });

  it('shows the empty state', async () => {
    mockActivity.listActivities = jest.fn(async () => ok([]));
    mockActivity.listPreferences = jest.fn(async () => ok([]));
    await open(<ActivitySourceScreen />);
    expect(await screen.findByText(t('activitySource.list.empty'))).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('shows a failed read with Retry, and Back first', async () => {
    mockActivity.listActivities = jest.fn(async () => err({ kind: 'offline' }));
    mockActivity.listPreferences = jest.fn(async () => ok([]));
    await open(<ActivitySourceScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(mockActivity.listActivities).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(t('activitySource.list.empty'))).toBeNull();
    await fireEvent.press(screen.getAllByRole('button')[0] as never);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

describe('wizard radio groups', () => {
  it('select and report their state through the kit group', async () => {
    seed(1, { format: { delimiter: null, dateOrder: null, decimalMark: null, headerRow: false } });
    await open(<FileScreen />);
    expect(await screen.findByLabelText(t('import.delimiter'))).toHaveProp('accessibilityRole', 'radiogroup');
    const semicolon = () => radio(t('import.delimiter.semicolon'));
    expect(semicolon().props.accessibilityState).toMatchObject({ checked: false, selected: false });
    await fireEvent.press(semicolon());
    expect(semicolon().props.accessibilityState).toMatchObject({ checked: true, selected: true });
    expect(radio(t('import.delimiter.comma')).props.accessibilityState.checked).toBe(false);
    expect(wizardState().format.delimiter).toBe('semicolon');
  });
});

describe('a cut exercise list', () => {
  it('says the list is too long on the exercises step', async () => {
    seed(1, READY);
    mockTransfer.listExercises = jest.fn(async () => err({ kind: 'truncated' }));
    await open(<ExercisesScreen />);
    expect(await screen.findByText(t('state.truncated'))).toBeTruthy();
  });
});

describe('a kept result of a resent import', () => {
  it('shows until the result screen is left, then its kept copy is discarded', async () => {
    mockTransfer.discardSentImport = jest.fn(async () => ok(undefined));
    keepSentImport(ACCOUNT_ID, {
      batchId: 'b1',
      rowCount: 2,
      importedCount: 2,
      duplicateCount: 0,
      sessionIds: ['a'],
      unresolvedLabels: [],
    } as never);
    const view = await open(<ResultScreen />);
    expect(await screen.findByText(t('import.doneSummary', { sets: '2', sessions: '1' }))).toBeTruthy();
    expect(mockTransfer.discardSentImport).not.toHaveBeenCalled();
    await view.unmount();
    expect(mockTransfer.discardSentImport).toHaveBeenCalledWith(ACCOUNT_ID);
    expect(sentImportFor(ACCOUNT_ID)).toBeNull();
  });
});

describe('a later step without its data', () => {
  it.each([
    ['columns', <ColumnsScreen key="c" />],
    ['exercises', <ExercisesScreen key="x" />],
    ['preview', <PreviewScreen key="p" />],
  ])('%s: returns to the file step only when it comes into focus', async (_name, element) => {
    setFocused(false);
    await open(element);
    await act(async () => undefined);
    expect(mockReplace).not.toHaveBeenCalled();
    await refocus();
    expect(mockReplace).toHaveBeenCalledWith('/import');
  });
});

describe('cancel from a later step', () => {
  it('asks first; only the destructive answer discards the draft and leaves', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    seed(1, READY);
    await open(<ExercisesScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('import.cancel') }));
    const buttons = alert.mock.calls[0]?.[2] as { style: string; onPress?: () => void }[];
    expect(mockTransfer.discardImportDraft).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
    await act(async () => buttons.find((b) => b.style === 'destructive')?.onPress?.());
    expect(mockTransfer.discardImportDraft).toHaveBeenCalledWith(ACCOUNT_ID);
    expect(wizardState().file).toBeNull();
    expect(mockReplace).toHaveBeenCalled();
  });
});

describe('a large preview', () => {
  it('draws a window of the rows and holds every row in the list', async () => {
    seed(200, { ...READY, links: { Genuflexiuni: { kind: 'new' } } });
    const view = await open(<PreviewScreen />);
    await screen.findByText(t('import.counts', { ready: '200', confirm: '0', dup: '0', possible: '0' }));
    const drawn = screen.getAllByText(new RegExp(`^${t('import.rowHeader')} \\d+$`)).length;
    expect(drawn).toBeGreaterThan(0);
    expect(drawn).toBeLessThan(50);
    const lists = view.container.queryAll((node) => Array.isArray(node.props.data) && node.props.data.length === 200);
    expect(lists.length).toBeGreaterThan(0);
  });
});

describe('Back at the top of the transfer screens', () => {
  it.each([
    ['import file', <FileScreen key="f" />],
    ['export', <ExportScreen key="e" />],
  ])('%s: the first control is Back and it leaves', async (_name, element) => {
    await open(element);
    await screen.findByRole('button', { name: t('action.back') });
    const first = screen.getAllByRole('button')[0];
    expect(first?.props.accessibilityLabel).toBe(t('action.back'));
    await fireEvent.press(first as never);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['columns', <ColumnsScreen key="c" />],
    ['exercises', <ExercisesScreen key="x" />],
    ['preview', <PreviewScreen key="p" />],
  ])('%s: the first control is Back and it goes to the earlier step', async (_name, element) => {
    seed(1, { ...READY, links: { Genuflexiuni: { kind: 'new' } } });
    await open(element);
    await screen.findByRole('button', { name: t('action.back') });
    const first = screen.getAllByRole('button')[0];
    expect(first?.props.accessibilityLabel).toBe(t('action.back'));
    await fireEvent.press(first as never);
    expect(mockPush.mock.calls.length + mockReplace.mock.calls.length).toBe(1);
  });
});

describe('a draft the device store refuses', () => {
  const failed = async () => ({ ok: false, error: { kind: 'device_store' } });

  it('a failed save is said on a later step and saved again on retry', async () => {
    mockTransfer.saveImportDraft = jest.fn().mockImplementationOnce(failed).mockResolvedValue(ok(undefined));
    seed(1, READY);
    await open(<FileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(screen.queryByText(t('import.draftFailed'))).toBeNull());
    expect(mockTransfer.saveImportDraft).toHaveBeenCalledTimes(2);
  });

  it('a failed read offers a retry', async () => {
    mockTransfer.readImportDraft = jest.fn().mockImplementationOnce(failed).mockResolvedValue(ok(null));
    await open(<FileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull());
    expect(mockTransfer.readImportDraft).toHaveBeenCalledTimes(2);
  });

  it('a failed discard keeps the draft on offer and says so', async () => {
    const file = { name: 'x.csv', text: csv(1), fingerprint: 'f'.repeat(64) };
    mockTransfer.readImportDraft = jest.fn(async () =>
      ok({ accountId: ACCOUNT_ID, file, format: FORMAT, links: {}, fixes: {}, ...READY }),
    );
    mockTransfer.discardImportDraft = jest.fn(failed);
    await open(<FileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('import.resume.discard') }));
    const confirm = await screen.findAllByRole('button', { name: t('import.resume.discard') });
    await fireEvent.press(confirm[confirm.length - 1] as never);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('import.resume.continue') })).toBeTruthy();
  });
});
