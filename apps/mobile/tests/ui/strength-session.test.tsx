// Task 715 part C (D-729 catch-up for Tasks 708 and 746): the confirmed session screen. The
// strength data port is a fake whose methods answer "offline" unless a test supplies them.
import { t } from '@reps/i18n';
import { Alert } from 'react-native';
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
    useNavigation: () => ({ dispatch: jest.fn() }),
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
const mockStrength: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_target, name: string) => (mockStrength[name] ??= jest.fn(mockOffline)) }),
}));

import { router as mockRouter } from 'expo-router';
import { Text } from 'react-native';
import { SessionScreen } from '../../src/features/strength/SessionScreen.tsx';

const EX = '88888888-8888-4888-8888-888888888888' as never;
const set = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  exerciseId: EX,
  position: 1,
  loadValue: '100',
  loadUnit: 'kg',
  reps: 5,
  exerciseName: 'Genuflexiuni',
  excludedFromComparison: false,
  ...over,
});
const workout = (over: Record<string, unknown> = {}) => ({
  id: 'w1',
  clientId: 'c1',
  sessionDate: '2026-12-10',
  source: 'logged',
  confirmedAt: '2026-12-10T10:00:00.000Z',
  revision: 1,
  deletedAt: null,
  sets: [set()],
  ...over,
});
const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));

const SID = 'w1' as never;
const two = () =>
  workout({
    sets: [set({ id: 's1', position: 1 }), set({ id: 's2', position: 2, reps: 8, loadValue: '90' })],
  });

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockStrength)) mockStrength[key]?.mockImplementation(mockOffline);
  mockOnline = true;
  mockStrength.getSession = jest.fn(async () => ok(two()));
});

/** Deleting a set asks first: this presses the destructive button of the dialog. */
const confirmAlerts = () =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.find((b) => b.style === 'destructive')?.onPress?.();
  });

describe('SessionScreen', () => {
  it('shows the sessions exercise and sets, and opens the exercise history', async () => {
    await open(<SessionScreen sessionId={SID} />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Genuflexiuni' }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('button', { name: new RegExp(`^${t('active.editSet')}`) })).toHaveLength(2);
  });
  it('renders the coaching slot', async () => {
    await open(<SessionScreen sessionId={SID} coaching={<Text>slot-coaching</Text>} />);
    expect(await screen.findByText('slot-coaching')).toBeTruthy();
  });
  it('shows not found for a missing session, and an error with a retry otherwise', async () => {
    mockStrength.getSession = jest.fn(async () => err({ kind: 'not_found' }));
    await open(<SessionScreen sessionId={SID} />);
    expect(await screen.findByText(t('session.missing'))).toBeTruthy();
  });
  it('retries a failed read', async () => {
    mockStrength.getSession = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'offline' }))
      .mockResolvedValue(ok(two()));
    await open(<SessionScreen sessionId={SID} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('button', { name: 'Genuflexiuni' })).toBeTruthy();
  });
  it('deletes one set with the session revision and renumbers the rest', async () => {
    confirmAlerts();
    mockStrength.reviseSession = jest.fn(async () => ok(workout({ revision: 2 })));
    await open(<SessionScreen sessionId={SID} />);
    await fireEvent.press(
      (await screen.findAllByRole('button', { name: new RegExp(`^${t('active.deleteSet')}`) }))[0] as never,
    );
    await waitFor(() =>
      expect(mockStrength.reviseSession).toHaveBeenCalledWith(
        expect.objectContaining({
          sessionId: 'w1',
          baseRevision: 1,
          sets: [expect.objectContaining({ id: 's2', position: 1 })],
        }),
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
  });
  it('asks before a set is deleted and sends nothing on Cancel; each button names its own set', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
      buttons?.find((b) => b.style === 'cancel')?.onPress?.();
    });
    mockStrength.reviseSession = jest.fn();
    await open(<SessionScreen sessionId={SID} />);
    const buttons = await screen.findAllByRole('button', { name: new RegExp(`^${t('active.deleteSet')}`) });
    const names = buttons.map((b) => String(b.props.accessibilityLabel));
    expect(new Set(names).size).toBe(2);
    expect(names.every((name) => name.includes('Genuflexiuni'))).toBe(true);
    await fireEvent.press(buttons[1] as never);
    expect(alert).toHaveBeenCalledTimes(1);
    expect(alert.mock.calls[0]?.[0]).toBe(names[1]);
    expect(mockStrength.reviseSession).not.toHaveBeenCalled();
  });
  it('refuses to delete the last set and says to delete the session', async () => {
    confirmAlerts();
    mockStrength.getSession = jest.fn(async () => ok(workout()));
    mockStrength.reviseSession = jest.fn();
    await open(<SessionScreen sessionId={SID} />);
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^${t('active.deleteSet')}`) }));
    expect(await screen.findByText(t('session.lastSet'))).toBeTruthy();
    expect(mockStrength.reviseSession).not.toHaveBeenCalled();
  });
  it('edits a set: checks the values first, then saves them', async () => {
    mockStrength.reviseSession = jest.fn(async () => ok(workout({ revision: 2 })));
    await open(<SessionScreen sessionId={SID} />);
    await fireEvent.press(
      (await screen.findAllByRole('button', { name: new RegExp(`^${t('active.editSet')}`) }))[0] as never,
    );
    await fireEvent.changeText(screen.getByLabelText(t('set.reps')), '0');
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    expect(mockStrength.reviseSession).not.toHaveBeenCalled();
    await fireEvent.changeText(screen.getByLabelText(t('set.reps')), '6');
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() =>
      expect(mockStrength.reviseSession).toHaveBeenCalledWith(
        expect.objectContaining({ sets: expect.arrayContaining([expect.objectContaining({ id: 's1', reps: 6 })]) }),
        expect.anything(),
      ),
    );
  });
  it('changes the day of the session and saves it', async () => {
    mockStrength.reviseSession = jest.fn(async () => ok(workout({ sessionDate: '2026-12-09', revision: 2 })));
    await open(<SessionScreen sessionId={SID} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('date.prevDay') }));
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() =>
      expect(mockStrength.reviseSession).toHaveBeenCalledWith(
        expect.objectContaining({ sessionDate: '2026-12-09' }),
        expect.anything(),
      ),
    );
  });
  it('does not send a change while offline', async () => {
    confirmAlerts();
    mockOnline = false;
    mockStrength.reviseSession = jest.fn();
    await open(<SessionScreen sessionId={SID} />);
    await fireEvent.press(
      (await screen.findAllByRole('button', { name: new RegExp(`^${t('active.deleteSet')}`) }))[0] as never,
    );
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(mockStrength.reviseSession).not.toHaveBeenCalled();
  });
  it('shows the conflict choice when the session changed elsewhere, and reapplies on request', async () => {
    confirmAlerts();
    const current = workout({ revision: 5, sets: [set({ id: 's1' }), set({ id: 's2', position: 2, reps: 9 })] });
    mockStrength.reviseSession = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'stale_revision', current }))
      .mockResolvedValue(ok(workout({ revision: 6 })));
    await open(<SessionScreen sessionId={SID} />);
    await fireEvent.press(
      (await screen.findAllByRole('button', { name: new RegExp(`^${t('active.deleteSet')}`) }))[0] as never,
    );
    expect(await screen.findByText(t('conflict.current'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('conflict.reapply') }));
    await waitFor(() =>
      expect(mockStrength.reviseSession).toHaveBeenLastCalledWith(
        expect.objectContaining({ baseRevision: 5 }),
        expect.anything(),
      ),
    );
  });
  it('deletes the session after a confirmation and offers to undo', async () => {
    mockStrength.setSessionDeleted = jest
      .fn()
      .mockResolvedValueOnce(ok(workout({ revision: 2, deletedAt: '2026-12-11T00:00:00.000Z' })))
      .mockResolvedValue(ok(workout({ revision: 3 })));
    await open(<SessionScreen sessionId={SID} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('session.delete') }));
    await fireEvent.press(screen.getByRole('button', { name: t('action.delete') }));
    await waitFor(() =>
      expect(mockStrength.setSessionDeleted).toHaveBeenCalledWith(
        { sessionId: 'w1', baseRevision: 1, deleted: true },
        expect.objectContaining({ operationId: OP_ID }),
      ),
    );
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(mockStrength.setSessionDeleted).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole('button', { name: 'Genuflexiuni' })).toBeTruthy();
  });
});
