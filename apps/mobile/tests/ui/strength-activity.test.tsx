// Task 715 part C (D-729 catch-up for Tasks 708 and 746): the activity screen. The
// strength data port is a fake whose methods answer "offline" unless a test supplies them.
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { OP_ID, fakeIdentity, ok, err, renderInSession, session } from './harness.tsx';

let mockOnline = true;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = {
    push: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  };
  return {
    router,
    useRouter: () => router,
    usePreventRemove: jest.fn(),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline }));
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
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
const mockActivity: Record<string, jest.Mock> = {};
const mockStrength: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  loadActivityServer: async () =>
    new Proxy(
      {},
      { get: (_target, name: string) => (name === 'then' ? undefined : (mockActivity[name] ??= jest.fn(mockOffline))) },
    ),
  strengthData: new Proxy({}, { get: (_target, name: string) => (mockStrength[name] ??= jest.fn(mockOffline)) }),
}));

import { tActivity } from '@reps/i18n/activity';
import { ActivityScreen } from '../../src/features/strength/ActivityScreen.tsx';

const TODAY = new Date().toISOString().slice(0, 10);
const entry = (over: Record<string, unknown> = {}) => ({
  id: 'a1',
  clientId: 'c1',
  activityDate: TODAY,
  kind: 'Alergare',
  durationSeconds: 1800,
  distanceM: null,
  steps: null,
  note: null,
  revision: 2,
  deletedAt: null,
  ...over,
});
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const fill = async (kind: string, minutes: string) => {
  await fireEvent.changeText(await screen.findByLabelText(tActivity('activity.field.kind')), kind);
  await fireEvent.changeText(screen.getByLabelText(tActivity('activity.field.minutes')), minutes);
};

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockActivity)) mockActivity[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockActivity.listActivities = jest.fn(async () => ok([entry()]));
});

describe('ActivityScreen', () => {
  it('lists the days activities with their duration', async () => {
    await open(<ActivityScreen />);
    expect(await screen.findByText('Alergare')).toBeTruthy();
    expect(screen.getByText(tActivity('activity.summary.minutes', { value: '30' }))).toBeTruthy();
  });
  it('says there is no activity on a day', async () => {
    mockActivity.listActivities = jest.fn(async () => ok([]));
    await open(<ActivityScreen />);
    expect(await screen.findByText(tActivity('activity.empty'))).toBeTruthy();
  });
  it('shows a load error with a retry', async () => {
    mockActivity.listActivities = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok([entry()]));
    await open(<ActivityScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText('Alergare')).toBeTruthy();
  });
  it('refuses a form with no kind or no measure and sends nothing', async () => {
    mockActivity.logActivity = jest.fn();
    await open(<ActivityScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: tActivity('activity.add') }));
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    expect(await screen.findByText(tActivity('activity.kindRequired'))).toBeTruthy();
    expect(mockActivity.logActivity).not.toHaveBeenCalled();
  });
  it('logs an activity with its duration in seconds', async () => {
    mockActivity.logActivity = jest.fn(async () => ok(entry({ id: 'a2' })));
    await open(<ActivityScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: tActivity('activity.add') }));
    await fill('Înot', '20');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    await waitFor(() =>
      expect(mockActivity.logActivity).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'Înot', durationSeconds: 1200, activityDate: TODAY }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('does not send while offline', async () => {
    mockOnline = false;
    mockActivity.logActivity = jest.fn();
    await open(<ActivityScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: tActivity('activity.add') }));
    await fill('Înot', '20');
    await fireEvent.press(screen.getByRole('button', { name: t('action.save') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockActivity.logActivity).not.toHaveBeenCalled();
  });
  it('edits an activity with its revision', async () => {
    mockActivity.reviseActivity = jest.fn(async () => ok(entry({ revision: 3 })));
    await open(<ActivityScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('action.edit')}`) }));
    await fireEvent.changeText(screen.getByLabelText(tActivity('activity.field.minutes')), '45');
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() =>
      expect(mockActivity.reviseActivity).toHaveBeenCalledWith(
        expect.objectContaining({ activityId: 'a1', baseRevision: 2 }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('shows the conflict choice when the activity changed elsewhere', async () => {
    mockActivity.reviseActivity = jest.fn(async () =>
      err({ kind: 'stale_revision', current: entry({ revision: 5, kind: 'Mers' }) }),
    );
    await open(<ActivityScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('action.edit')}`) }));
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    expect(await screen.findByText(t('conflict.current'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('conflict.reapply') })).toBeTruthy();
  });
  it('deletes after a confirmation and offers to undo', async () => {
    mockActivity.setActivityDeleted = jest
      .fn()
      .mockResolvedValueOnce(ok(entry({ revision: 3, deletedAt: '2026-12-17T00:00:00.000Z' })))
      .mockResolvedValue(ok(entry({ revision: 4 })));
    await open(<ActivityScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('action.delete')}`) }));
    await fireEvent.press(screen.getByRole('button', { name: tActivity('activity.deleteConfirm') }));
    await waitFor(() =>
      expect(mockActivity.setActivityDeleted).toHaveBeenCalledWith(
        { activityId: 'a1', baseRevision: 2, deleted: true },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(mockActivity.setActivityDeleted).toHaveBeenCalledTimes(2));
  });
  it('moves to the previous day and reads that day', async () => {
    await open(<ActivityScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: t('date.prevDay') }));
    await waitFor(() => expect((mockActivity.listActivities as jest.Mock).mock.calls.length).toBeGreaterThan(1));
  });
});
