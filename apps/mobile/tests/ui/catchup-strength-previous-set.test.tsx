// D-729 catch-up, Task 201: the previous set label on the native set row. F-057 is not selected (the flag is false in
// every build), so the flag is turned on here to reach the row.
import { shortDate, t } from '@reps/i18n';
import { tPreviousSet } from '@reps/i18n/w4strength';
import type { CivilDate } from '@reps/shared/time';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { EX, EX2, deferred, draft, draftSet, state, strength } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, err, renderInSession, session } from './harness.tsx';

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
jest.mock('../../src/features/feature-constants.ts', () => ({
  ...jest.requireActual('../../src/features/feature-constants.ts'),
  FEATURE_F_057: true,
}));
const mockRead = jest.fn();
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
  readPreviousSet: (...args: unknown[]) => mockRead(...args),
}));

import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';

const previous = (load: string) => ({
  sessionDate: '2026-12-01',
  loadValue: load,
  loadUnit: 'kg',
  reps: 8,
  fromOtherRoutine: false,
});
const unnamed = (load: string) =>
  tPreviousSet('strength.previousSet.unnamed', {
    // The year shows once the session is from an earlier one.
    date: shortDate('2026-12-01' as CivilDate, new Date().toLocaleDateString('sv-SE') as CivilDate),
    set: `${load} kg × 8`,
  });
const anyLabel = () => screen.queryByText(/1 dec\./);
const choose = async (exercise: string) =>
  fireEvent.press(
    await screen.findByRole('button', {
      name: t('a11y.itemAction', { action: t('active.addSet'), item: exercise }),
    }),
  );
const open = () => renderInSession(<ActiveWorkoutScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  state.online = true;
  strength.loadDraft = jest.fn(async () =>
    ok(draft({ sets: [draftSet(), draftSet({ id: 's2', exerciseId: EX2, position: 2, exerciseName: 'Ramat' })] })),
  );
  strength.resumePrefill = jest.fn(async () => null);
  mockRead.mockReset();
  mockRead.mockImplementation(async () => ok(previous('37.5')));
});

describe('previous set label on the native set row', () => {
  it('shows the previous set of the chosen exercise, asked with no routine', async () => {
    await open();
    await choose('Genuflexiuni');
    expect(await screen.findByText(unnamed('37,5'))).toBeTruthy();
    expect(mockRead).toHaveBeenCalledWith(EX, null);
  });

  it.each([
    ['there is no previous set', async () => ok(null)],
    ['the read fails', async () => err({ kind: 'offline' })],
  ])('shows nothing when %s', async (_name, answer) => {
    mockRead.mockImplementation(answer);
    await open();
    await choose('Genuflexiuni');
    await waitFor(() => expect(mockRead).toHaveBeenCalled());
    expect(anyLabel()).toBeNull();
  });

  it('never shows the set of another exercise, also when its answer arrives last', async () => {
    const slow = deferred<unknown>();
    mockRead.mockImplementation((id: string) => (id === EX ? slow.promise : new Promise(() => undefined)));
    await open();
    await choose('Genuflexiuni');
    await choose('Ramat');
    await waitFor(() => expect(mockRead).toHaveBeenCalledWith(EX2, null));
    await act(async () => slow.resolve(ok(previous('37.5'))));
    expect(anyLabel()).toBeNull();
  });
});
