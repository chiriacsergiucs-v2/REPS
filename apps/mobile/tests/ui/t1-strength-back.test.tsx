// planning/test-gaps.md "audit mobile W4 (L-53)", strength part left over from catchup-last-back.test.tsx: the loading
// states, and the missing, deleted and not-found session. Whether those last three should say "Back" is the owner's call,
// so for them only "the first control leaves the screen" is checked.
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { fireEvent, screen } from '@testing-library/react-native';
import { EX, router, strength, workout } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, err, renderInSession, session } from './harness.tsx';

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
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
}));

import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';
import { ExerciseHistoryScreen } from '../../src/features/strength/ExerciseHistoryScreen.tsx';
import { StrengthNotFound } from '../../src/features/strength/NotFound.tsx';
import { ReassignScreen } from '../../src/features/strength/ReassignScreen.tsx';
import { SessionScreen } from '../../src/features/strength/SessionScreen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const ID = '55555555-5555-4555-8555-555555555555' as Uuid;
const never = () => new Promise<never>(() => undefined);
const first = () => screen.getAllByRole('button')[0] as never;
const left = () => router.back.mock.calls.length + router.replace.mock.calls.length;

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
});

describe('loading states of pushed strength screens', () => {
  it.each([
    ['exercise history', <ExerciseHistoryScreen key="h" exerciseId={EX as Uuid} />, 'listExerciseSessions'],
    [
      'reassign',
      <ReassignScreen key="r" exerciseId={EX as Uuid} sessionNoteCounts={async () => new Map()} />,
      'listExerciseSessions',
    ],
    ['active workout', <ActiveWorkoutScreen key="a" />, 'loadDraft'],
  ])('%s: Back is the first control and leaves', async (_name, element, read) => {
    strength[read] = jest.fn(never);
    await open(element);
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
    expect(screen.getAllByRole('button')[0]?.props.accessibilityLabel).toBe(t('action.back'));
    await fireEvent.press(first());
    expect(left()).toBe(1);
  });
});

describe('session screens with no session to show', () => {
  it.each([
    ['loading', never, t('state.loading')],
    ['missing', async () => err({ kind: 'not_found' }), t('session.missing')],
  ])('%s session: the first control leaves the screen', async (_name, read, text) => {
    strength.getSession = jest.fn(read);
    await open(<SessionScreen sessionId={ID} />);
    expect(await screen.findByText(text)).toBeTruthy();
    await fireEvent.press(first());
    expect(left()).toBe(1);
  });

  it('deleted session: the first control leaves the screen', async () => {
    strength.getSession = jest.fn(async () => ok(workout()));
    strength.setSessionDeleted = jest.fn(async () =>
      ok(workout({ revision: 2, deletedAt: '2026-12-11T00:00:00.000Z' })),
    );
    await open(<SessionScreen sessionId={ID} />);
    await press(t('session.delete'));
    await press(t('action.delete'));
    expect(await screen.findByText(t('session.deleted'))).toBeTruthy();
    await fireEvent.press(first());
    expect(left()).toBe(1);
  });

  it('a route with a bad id: the first control leaves the screen', async () => {
    await open(<StrengthNotFound />);
    expect(await screen.findByText(t('session.missing'))).toBeTruthy();
    await fireEvent.press(first());
    expect(left()).toBe(1);
  });
});
