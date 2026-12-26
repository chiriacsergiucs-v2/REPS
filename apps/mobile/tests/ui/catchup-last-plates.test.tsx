// planning/test-gaps.md "audit mobile review (sheet backdrop)", the plates sheet: an outside tap closes it before any
// input and keeps it, with the input, after.
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { draft, strength } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-strength-mocks.tsx').expoRouter());
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => jest.requireActual('./catchup-strength-mocks.tsx').transfer());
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

const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));
const openPlates = async () => press(t('active.plates'));
/** The area outside the sheet: the absolutely placed, not accessible pressable under it. */
const tapOutside = async () => {
  const [backdrop] = screen.container.queryAll(
    (node) => node.props.accessible === false && JSON.stringify(node.props.style ?? '').includes('"absolute"'),
  );
  expect(backdrop).toBeTruthy();
  await fireEvent.press(backdrop as never);
};

/** Answers "discard" to the question a sheet with typed input asks before closing. */
const confirmEveryDiscard = () =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.find((b) => b.style === 'destructive')?.onPress?.();
  });

beforeEach(async () => {
  jest.clearAllMocks();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  strength.loadDraft = jest.fn(async () => ok(draft()));
  strength.saveDraft = jest.fn(async () => ok(undefined));
  strength.listExercises = jest.fn(async () => ok([]));
  strength.restTimers = jest.fn(async () => ok([]));
  strength.reminders = jest.fn(async () => ok([]));
  strength.equipment = jest.fn(async () => ok(null));
  strength.resumePrefill = jest.fn(async () => null);
  await renderInSession(<ActiveWorkoutScreen />, fakeIdentity({ restoreSession: async () => ok(session) }));
  await press(t('a11y.itemAction', { action: t('active.addSet'), item: 'Genuflexiuni' }));
});

describe('plates sheet backdrop', () => {
  it('an outside tap closes the sheet before any input', async () => {
    await openPlates();
    expect(await screen.findByLabelText(t('plates.bar'))).toBeTruthy();
    await tapOutside();
    await waitFor(() => expect(screen.queryByLabelText(t('plates.bar'))).toBeNull());
  });

  it.each(['plates.bar', 'plates.target'] as const)('after typing in %s an outside tap keeps it', async (field) => {
    await openPlates();
    await fireEvent.changeText(await screen.findByLabelText(t(field)), '37');
    await tapOutside();
    expect(screen.getByLabelText(t(field)).props.value).toBe('37');
  });

  it('after a choice an outside tap keeps it, and a reopened sheet closes again', async () => {
    await openPlates();
    await fireEvent.press(await screen.findByRole('radio', { name: t('plates.collarsNo') }));
    await tapOutside();
    expect(screen.getByLabelText(t('plates.bar'))).toBeTruthy();
    // Close asks before it drops the choice.
    confirmEveryDiscard();
    await press(t('action.close'));
    await openPlates();
    await tapOutside();
    await waitFor(() => expect(screen.queryByLabelText(t('plates.bar'))).toBeNull());
  });
});
