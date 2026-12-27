// A second press on "Start workout" on the Workouts tab while the first draft is being made starts nothing.
import { t } from '@reps/i18n';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { deferred, draft, router, strength } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-strength-mocks.tsx').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-strength-mocks.tsx');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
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
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
}));

import { WorkoutsScreen } from '../../src/features/strength/WorkoutsScreen.tsx';

it('a double press on the Workouts tab starts one draft and opens it once', async () => {
  const slow = deferred<unknown>();
  strength.loadDraft = jest.fn(async () => ok(null));
  strength.listSessions = jest.fn(async () => ok([]));
  strength.startDraft = jest.fn(() => slow.promise);
  await renderInSession(<WorkoutsScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
  const start = await screen.findByRole('button', { name: t('journal.startWorkout') });
  await fireEvent.press(start);
  await fireEvent.press(start);
  expect(strength.startDraft).toHaveBeenCalledTimes(1);
  await act(async () => slow.resolve(ok(draft())));
  expect(router.push).toHaveBeenCalledTimes(1);
});
