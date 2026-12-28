// Task 933: the phone's day reference section is closed by default, presets nothing and credits EFSA, and sign-out
// removes the age and sex kept on the device.
import { foodData, foodReferenceReads, type FoodEntry } from '@reps/domain-food';
import { tFoodExtras } from '@reps/i18n/food-extras';
import type { CivilDate } from '@reps/shared/time';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { registerNativeDeviceStore } from '../../src/platform/device-store.ts';
import { DayReference } from '../../src/features/food/DayReference.tsx';
import { useSession } from '../../src/session/session.tsx';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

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

const entries = [{ id: 'e1', revision: 1, catalogProductId: null }] as unknown as FoodEntry[];
const signedIn = () => fakeIdentity({ restoreSession: async () => ok(session), signOut: async () => undefined });

let api: ReturnType<typeof useSession> | null = null;
function Probe() {
  api = useSession();
  return <Text>{api.account ? 'in' : 'out'}</Text>;
}

beforeAll(() => registerNativeDeviceStore());
beforeEach(() => {
  jest.spyOn(foodReferenceReads, 'readReferenceRows').mockResolvedValue(ok([]));
  jest.spyOn(foodReferenceReads, 'readMicronutrients').mockResolvedValue(ok(new Map()));
  jest.spyOn(foodData, 'getDayNutrients').mockResolvedValue(ok({ lines: [] } as never));
});
afterEach(() => jest.restoreAllMocks());

it('reads nothing until opened, then presets nothing and credits EFSA', async () => {
  await renderInSession(
    <DayReference date={'2026-12-08' as CivilDate} accountId={ACCOUNT_ID} entries={entries} reloadKey={0} />,
    signedIn(),
  );
  const open = await screen.findByRole('button', { name: tFoodExtras('food.drv.title') });
  expect(foodReferenceReads.readReferenceRows).not.toHaveBeenCalled();
  await fireEvent.press(open);
  expect(await screen.findByText(tFoodExtras('food.drv.source'))).toBeTruthy();
  expect(screen.getByLabelText(tFoodExtras('food.drv.age')).props.value).toBe('');
  expect(screen.queryAllByRole('radio', { checked: true })).toHaveLength(0);
});

it('sign-out removes the age and sex kept for the account', async () => {
  await foodReferenceReads.saveProfile(ACCOUNT_ID, { age: 30, sex: 'female' });
  await renderInSession(<Probe />, signedIn(), { gate: false });
  expect(await screen.findByText('in')).toBeTruthy();
  await act(async () => {
    await api?.signOut();
  });
  expect(await foodReferenceReads.readProfile(ACCOUNT_ID)).toEqual(ok({ age: null, sex: null }));
});
