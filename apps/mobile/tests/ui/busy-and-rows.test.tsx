// Audit batch B038, phone: the water buttons are busy while a save is in flight, and a table row is spoken with its
// column names.
import { t } from '@reps/i18n';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { resetFakes, ports } from './catchup-food-mocks.ts';
import { ACCOUNT_ID, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);

import { WaterSection } from '../../src/features/food/WaterSection.tsx';
import { spellCode } from '../../src/features/consent/spell-code.ts';
import { RawRowsTable } from '../../src/features/transfer/shared.tsx';

beforeEach(() => resetFakes());

it('locks the water buttons while a save is in flight', async () => {
  ports.foodData.getWaterDay = jest.fn(async () => ok({ entries: [], totalMl: 0, goalMl: null }));
  ports.foodData.saveWaterEntry = jest.fn(() => new Promise(() => undefined));
  await renderInSession(
    <WaterSection date={'2026-12-01' as never} accountId={ACCOUNT_ID} onChanged={jest.fn()} />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );
  const add = await screen.findByRole('button', { name: t('food.water.add') });
  const quick = screen.getAllByRole('button')[0] as never;
  await fireEvent.press(quick);
  await waitFor(() => expect(ports.foodData.saveWaterEntry).toHaveBeenCalledTimes(1));
  expect(add).toBeDisabled();
});

it('speaks each table row with its column names', async () => {
  await render(<RawRowsTable caption="Rânduri" header={['Data', 'Set']} rows={[['1 dec', '3']]} />);
  expect(screen.getByLabelText(/Data.*1 dec.*Set.*3/)).toBeTruthy();
});

it('spells an invite code one character at a time', () => {
  expect(spellCode('AB12')).toBe('A B 1 2');
});
