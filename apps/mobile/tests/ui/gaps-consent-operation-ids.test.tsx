// Mobile audit second pass, D2-3 (BR-019): operation ids through the real `runWithPending` on the consent section, the
// consent step and the meal reminder. An unconfirmed try is retried with the same id; after a definitive answer the next
// try is a new command. Sharing and the invitations are in sharing-operation-ids, operation-ids and catchup-app-consent.
import { clearPendingStore, setUuidSource } from '@reps/backend';
import { t } from '@reps/i18n';
import { tReminders } from '@reps/i18n/reminders';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { consentGiven, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => ({}),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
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

import { ConsentSection } from '../../src/features/identity/ConsentSection.tsx';
import { ConsentStepScreen } from '../../src/features/identity/ConsentStepScreen.tsx';
import { ReminderSettingsScreen } from '../../src/features/settings/ReminderSettingsScreen.tsx';

let seq = 0;
setUuidSource(() => `00000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`);
beforeEach(() => clearPendingStore());

const signedIn = (extra: Record<string, unknown>) => fakeIdentity({ restoreSession: async () => ok(session), ...extra });
/** The operation id in the n-th argument of every call. */
const ids = (mock: jest.Mock, arg = 0) =>
  mock.mock.calls.map((call) => (call[arg] as { operationId: string }).operationId);

it('consent section: keeps the withdrawal id after an unconfirmed answer, a new one after a refusal', async () => {
  const withdrawHealthConsent = jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
    .mockResolvedValueOnce(err({ kind: 'server' }))
    .mockResolvedValue(ok({ ...consentGiven, withdrawnAt: '2026-12-20T10:00:00.000Z' }));
  await renderInSession(
    <ConsentSection />,
    signedIn({ getHealthConsents: async () => ok([consentGiven]), withdrawHealthConsent }),
  );
  const name = t('account.consent.withdraw');
  for (const calls of [1, 2, 3]) {
    await fireEvent.press(await screen.findByRole('button', { name }));
    await fireEvent.press(screen.getAllByRole('button', { name }).at(-1) as never);
    await waitFor(() => expect(withdrawHealthConsent).toHaveBeenCalledTimes(calls));
  }
  const sent = ids(withdrawHealthConsent);
  expect(sent[1]).toBe(sent[0]);
  expect(sent[2]).not.toBe(sent[1]);
});

it('consent step: keeps the consent id after an unconfirmed answer, a new one after a refusal', async () => {
  const giveHealthConsent = jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
    .mockResolvedValueOnce(err({ kind: 'server' }))
    .mockResolvedValue(ok(consentGiven));
  await renderInSession(<ConsentStepScreen />, signedIn({ giveHealthConsent }));
  const agree = async () => fireEvent.press(await screen.findByRole('button', { name: t('consent.agree') }));
  await agree();
  expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
  await agree();
  expect(await screen.findByText(t('error.generic'))).toBeTruthy();
  await agree();
  await waitFor(() => expect(giveHealthConsent).toHaveBeenCalledTimes(3));
  const sent = ids(giveHealthConsent);
  expect(sent[1]).toBe(sent[0]);
  expect(sent[2]).not.toBe(sent[1]);
});

it('meal reminder: keeps the save id after an unconfirmed answer, a new one for the same values after success', async () => {
  const stored = {
    kind: 'meal_reminder',
    localTime: '13:30',
    timeZone: 'Europe/Bucharest',
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    channel: 'email',
    enabled: true,
    revision: 3,
  };
  const saveNotificationPreference = jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
    .mockResolvedValue(ok({}));
  await renderInSession(
    <ReminderSettingsScreen />,
    signedIn({ getNotificationPreferences: async () => ok([stored]), saveNotificationPreference }),
  );
  const save = async () =>
    fireEvent.press(await screen.findByRole('button', { name: tReminders('reminders.save') }));
  await save();
  expect(await screen.findByText(tReminders('reminders.notSaved'))).toBeTruthy();
  await save();
  expect(await screen.findByText(tReminders('reminders.saved'))).toBeTruthy();
  await save();
  await waitFor(() => expect(saveNotificationPreference).toHaveBeenCalledTimes(3));
  const sent = ids(saveNotificationPreference, 1);
  expect(sent[1]).toBe(sent[0]);
  expect(sent[2]).not.toBe(sent[1]);
});
