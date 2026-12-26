// planning/test-gaps.md audit batch B026, phone part: the exercise history is a FlatList, and the records and the progress
// points use the whole history, not only the window that is drawn. How it scrolls needs a device.
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { civilDateAt, deviceZone } from '@reps/shared/time';
import { screen } from '@testing-library/react-native';
import { EX, set, strength, workout } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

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

import { ExerciseHistoryScreen } from '../../src/features/strength/ExerciseHistoryScreen.tsx';
import { shortDate } from '../../src/features/strength/shared.ts';

const COUNT = 200;
const today = civilDateAt(new Date().toISOString() as never, deviceZone());
const day = (i: number) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
// The oldest session holds the heaviest set.
const sessions = Array.from({ length: COUNT }, (_, i) =>
  workout({
    id: `w${i}`,
    sessionDate: day(i),
    sets: [set({ id: `s${i}`, loadValue: i === 0 ? '200' : '100' })],
  }),
);

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  strength.listExerciseSessions = jest.fn(async () => ok(sessions));
});

it('a long history is a list drawn a window at a time, with records and progress from all of it', async () => {
  await renderInSession(
    <ExerciseHistoryScreen exerciseId={EX as Uuid} />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );
  expect(await screen.findByText(t('exerciseHistory.records'))).toBeTruthy();
  // The heaviest set is in the oldest session, far outside the first window of the sets.
  const at = t('exerciseHistory.recordAt', { value: '200 kg', date: shortDate(day(0) as never, today as never) });
  expect(screen.getByText(at)).toBeTruthy();
  const [list] = screen.container.queryAll((node) => Array.isArray(node.props.data));
  const data = (list?.props.data ?? []) as { kind: string }[];
  expect(data.filter((item) => item.kind === 'point')).toHaveLength(COUNT);
  expect(data.filter((item) => item.kind === 'set')).toHaveLength(COUNT);
  // Only a first window of rows exists.
  expect(screen.getAllByRole('button').length).toBeLessThan(COUNT / 2);
});
