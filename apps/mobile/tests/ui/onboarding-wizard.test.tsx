// The native setup wizard: skipping records it as seen; a health screening answer blocks the targets.
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { ACCOUNT_ID, OP_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => ({
  ...jest.requireActual('./catchup-strength-mocks.tsx').expoRouter(),
  usePathname: () => '/journal',
}));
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

jest.mock('@reps/app-core/onboarding-presets', () => ({
  ...jest.requireActual('@reps/app-core/onboarding-presets'),
  readExisting: jest.fn(async () => ({
    accountId: 'a',
    goals: [],
    water: [{ nutrient: 'water', amount: '1500', unit: 'ml', weekday: null }],
    plan: null,
    slots: [],
    routines: [],
    days: [],
  })),
}));

import { OnboardingSheet } from '../../src/features/onboarding/OnboardingSheet.tsx';

const markOnboardingSeen = jest.fn(async () => ok({} as never));
const onDone = jest.fn();
const open = () =>
  renderInSession(
    <OnboardingSheet onDone={onDone} />,
    fakeIdentity({ restoreSession: async () => ok(session), markOnboardingSeen }),
  );
const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

beforeEach(() => jest.clearAllMocks());

it('records the wizard as seen when skipped', async () => {
  await open();
  await press(t('onboarding.skip'));
  await waitFor(() => expect(markOnboardingSeen).toHaveBeenCalledWith({ operationId: OP_ID, accountId: ACCOUNT_ID }));
  expect(onDone).toHaveBeenCalled();
});

it('shows the blocked state after a yes to the health screening', async () => {
  await open();
  await fireEvent.press(await screen.findByRole('radio', { name: t('onboarding.yes') }));
  await press(t('onboarding.start'));
  for (let step = 1; step < 5; step++) await press(t('onboarding.next'));
  expect(await screen.findByText(t('onboarding.blocked'))).toBeTruthy();
  expect(markOnboardingSeen).not.toHaveBeenCalled();
});

it('compares an existing water target with the suggestion, keeping it by default', async () => {
  await open();
  await fireEvent.press(await screen.findByRole('radio', { name: t('onboarding.no') }));
  await press(t('onboarding.start'));
  await fireEvent.press(await screen.findByRole('radio', { name: t('onboarding.sex.male') }));
  await fireEvent.changeText(screen.getByLabelText(t('onboarding.age')), '30');
  await fireEvent.changeText(screen.getByLabelText(t('onboarding.weight')), '80');
  for (let step = 1; step < 5; step++) await press(t('onboarding.next'));
  expect(await screen.findByText(t('onboarding.compare.water', { amount: '1500' }))).toBeTruthy();
  expect(screen.getByRole('radio', { name: t('onboarding.compare.keep') })).toBeChecked();
});
