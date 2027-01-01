// Task 767, F-010: the native routines screen and the deletion of every routine after a consent withdrawal.
import { t } from '@reps/i18n';
import { tRoutines } from '@reps/i18n/routines';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, OP_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-strength-mocks.tsx').expoRouter());
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
const mockList = jest.fn();
const mockDelete = jest.fn();
const mockDeleteAll = jest.fn();
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  backendRoutineServer: {
    listRoutines: () => mockList(),
    deleteRoutine: (...args: unknown[]) => mockDelete(...args),
  },
  deleteAllRoutines: (...args: unknown[]) => mockDeleteAll(...args),
}));

import { DeleteRoutines } from '../../src/features/strength/DeleteRoutines.tsx';
import { RoutinesScreen } from '../../src/features/strength/RoutinesScreen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const line = { exerciseName: 'Genuflexiuni', targetSets: 3, repsLow: 8, repsHigh: 10, restSeconds: 90, hold: false };
const routine = { id: 'r1', revision: 4, name: 'Forță A', weekday: 1, lines: [line] };

it('shows the day and the lines and deletes a routine after its question', async () => {
  mockList.mockResolvedValueOnce(ok([routine])).mockResolvedValue(ok([]));
  mockDelete.mockResolvedValue(ok({ id: 'r1', revision: 5 }));
  await open(<RoutinesScreen />);
  expect(await screen.findByText(tRoutines('routines.day.1'))).toBeTruthy();
  const reps = tRoutines('routines.line', { sets: '3', reps: '8–10' });
  expect(screen.getByText([reps, tRoutines('routines.rest', { seconds: '90' })].join(' · '))).toBeTruthy();
  await press(tRoutines('routines.deleteNamed', { name: routine.name }));
  expect(mockDelete).not.toHaveBeenCalled();
  await press(tRoutines('routines.delete'));
  await waitFor(() =>
    expect(mockDelete).toHaveBeenCalledWith(
      { routineId: 'r1', baseRevision: 4 },
      { operationId: OP_ID, accountId: ACCOUNT_ID },
    ),
  );
  expect(await screen.findByText(tRoutines('routines.empty'))).toBeTruthy();
  expect(screen.getByText(tRoutines('routines.deleted'))).toBeTruthy();
});

it('deletes every routine after its question', async () => {
  mockDeleteAll.mockResolvedValue(ok({ removed: 1 }));
  await open(<DeleteRoutines />);
  await press(t('account.deleteRoutines'));
  expect(mockDeleteAll).not.toHaveBeenCalled();
  await press(t('action.delete'));
  expect(await screen.findByText(t('account.deleteRoutines.done'))).toBeTruthy();
  expect(mockDeleteAll).toHaveBeenCalledWith({ operationId: OP_ID, accountId: ACCOUNT_ID });
});
