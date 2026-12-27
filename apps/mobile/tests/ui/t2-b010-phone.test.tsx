// planning/test-gaps.md audit batch B010, phone parts: a retry after an unconfirmed fast start or end sends the same
// payload and operation id (P1-12), a failed restore of a deleted session shows the error and keeps the Undo (P1-29), a
// stepped session date saves nothing until Save (P5-22). The real pending runner is used; only the id source counts.
import { clearPendingStore, setUuidSource } from '@reps/backend';
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ports, resetFakes } from './catchup-food-mocks.ts';
import { strength, workout } from './catchup-strength-mocks.tsx';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
}));

import { FastingSection } from '../../src/features/food/FastingSection.tsx';
import { SessionScreen } from '../../src/features/strength/SessionScreen.tsx';

const identity = () => fakeIdentity({ restoreSession: async () => ok(session) });
const unconfirmed = () => err({ kind: 'unconfirmed' });
let ids = 0;

beforeEach(() => {
  resetFakes();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  clearPendingStore();
  ids = 0;
  setUuidSource(() => `00000000-0000-4000-8000-00000000000${(ids += 1)}`);
});

describe('a held fast instant on the phone', () => {
  const openFast = {
    id: 'fa1',
    accountId: ACCOUNT_ID,
    startedAt: '2026-12-10T18:00:00.000Z',
    endedAt: null,
    revision: 1,
  };
  it.each([
    ['start', 'startFast', [], 'food.fasting.start'],
    ['end', 'endFast', [openFast], 'food.fasting.end'],
  ] as const)('%s: the retry after an unconfirmed answer is the same command', async (_name, command, fasts, key) => {
    ports.foodData.getFasts = jest.fn(async () => ok(fasts));
    ports.foodData[command] = jest.fn(async () => unconfirmed());
    await renderInSession(<FastingSection accountId={ACCOUNT_ID} />, identity());
    const button = await screen.findByRole('button', { name: t(key) });
    await fireEvent.press(button);
    await waitFor(() => expect(ports.foodData[command]).toHaveBeenCalledTimes(1));
    // The clock has moved on between the two presses.
    await new Promise((resolve) => setTimeout(resolve, 5));
    await fireEvent.press(screen.getByRole('button', { name: t(key) }));
    await waitFor(() => expect(ports.foodData[command]).toHaveBeenCalledTimes(2));
    const calls = ports.foodData[command]?.mock.calls ?? [];
    expect(calls[1]?.[0]).toEqual(calls[0]?.[0]);
    expect(calls[1]?.[1].operationId).toBe(calls[0]?.[1].operationId);
  });
});

describe('the confirmed session on the phone', () => {
  const open = async () => {
    strength.getSession = jest.fn(async () => ok(workout()));
    await renderInSession(<SessionScreen sessionId={'w1' as never} />, identity());
    await screen.findByRole('button', { name: t('session.delete') });
  };

  it('a failed restore shows the error and keeps the Undo', async () => {
    strength.setSessionDeleted = jest
      .fn()
      .mockResolvedValueOnce(ok(workout({ revision: 2, deletedAt: '2026-12-11T00:00:00.000Z' })))
      .mockResolvedValue(unconfirmed());
    await open();
    await fireEvent.press(screen.getByRole('button', { name: t('session.delete') }));
    await fireEvent.press(screen.getByRole('button', { name: t('action.delete') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('action.undoDelete') })).toBeTruthy();
    expect(screen.getByText(t('session.deleted'))).toBeTruthy();
  });

  it('stepping the date saves nothing before Save', async () => {
    strength.reviseSession = jest.fn(async () => ok(workout({ sessionDate: '2026-12-08', revision: 2 })));
    await open();
    await fireEvent.press(screen.getByRole('button', { name: t('date.prevDay') }));
    await fireEvent.press(screen.getByRole('button', { name: t('date.prevDay') }));
    expect(strength.reviseSession).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: t('action.saveChanges') }));
    await waitFor(() => expect(strength.reviseSession).toHaveBeenCalledTimes(1));
    expect(strength.reviseSession?.mock.calls[0]?.[0]).toMatchObject({ sessionDate: '2026-12-08' });
  });
});
