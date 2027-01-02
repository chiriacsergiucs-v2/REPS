// planning/test-gaps.md audit batch B009, phone parts (P1-03, P3-14, P4-08, P5-45, P5-49): the routine editor's Discard
// asks first, the activity delete says an unconfirmed answer, and Android back closes only the sign-in step or preview.
import { t } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import { tReassign } from '@reps/i18n/reassign';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ports, resetFakes, state } from './catchup-food-mocks.ts';
import { EX, EX2, strength, workout } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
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
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);
const mockActivity: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
  // `then` stays undefined, or awaiting the server would never resolve.
  loadActivityServer: async () => ({
    listActivities: (...args: unknown[]) => mockActivity.listActivities?.(...args),
    setActivityDeleted: (...args: unknown[]) => mockActivity.setActivityDeleted?.(...args),
  }),
}));

import { RoutineScreen } from '../../src/features/food/RoutineScreen.tsx';
import { SignInScreen } from '../../src/features/identity/SignInScreen.tsx';
import { ActivityScreen } from '../../src/features/strength/ActivityScreen.tsx';
import { ReassignScreen } from '../../src/features/strength/ReassignScreen.tsx';

const identity = (over = {}) => fakeIdentity({ restoreSession: async () => ok(session), ...over });
const item = {
  id: 'r1',
  revision: 1,
  foodName: 'Ovăz',
  labelEnergyValue: '1250',
  energyUnit: 'kcal',
  basis: 'per_100_g',
  portionQuantity: '1500',
  weekdays: [1],
  active: true,
};
const TODAY = new Date().toISOString().slice(0, 10);
const activity = {
  id: 'a1',
  clientId: 'c1',
  activityDate: TODAY,
  kind: 'Alergare',
  durationSeconds: 1800,
  distanceM: null,
  steps: null,
  note: null,
  revision: 2,
  deletedAt: null,
};
const back = () => act(async () => state.guard?.callback({ data: { action: 'back' } }));
let alert: jest.SpyInstance;
const answer = (style: 'cancel' | 'destructive') =>
  act(async () =>
    alert.mock.calls
      .at(-1)?.[2]
      ?.find((b: { style?: string }) => b.style === style)
      ?.onPress?.(),
  );

beforeEach(() => {
  resetFakes();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  mockActivity.listActivities = jest.fn(async () => ok([activity]));
  ports.foodSuggestions.getRoutineSources = jest.fn(async () => ok({ items: [item] }));
});

const openRoutine = async () => {
  await renderInSession(<RoutineScreen itemId={null} />, identity());
  await fireEvent.press(
    await screen.findByRole('button', { name: t('food.suggestions.edit', { name: item.foodName }) }),
  );
};

describe('the phone routine editor', () => {
  it.each(['Discard'])('%s drops typed values only after a yes', async (how) => {
    await openRoutine();
    await fireEvent.changeText(screen.getByLabelText(t('food.form.name')), 'Orez');
    const leave = () =>
      how === 'Discard' ? fireEvent.press(screen.getByRole('button', { name: t('food.form.discard') })) : back();
    await leave();
    expect(alert).toHaveBeenCalledTimes(1);
    await answer('cancel');
    expect(screen.getByLabelText(t('food.form.name')).props.value).toBe('Orez');
    await leave();
    await answer('destructive');
    expect(screen.queryByLabelText(t('food.form.name'))).toBeNull();
  });
});

describe('the phone activity screen', () => {
  const open = async () => {
    await renderInSession(<ActivityScreen />, identity());
    // The row's title carries the measures after the kind.
    await screen.findByText(new RegExp(`^${activity.kind}( · |$)`));
  };

  it('an unconfirmed delete says it is unconfirmed', async () => {
    mockActivity.setActivityDeleted = jest.fn(async () => ({ ok: false, error: { kind: 'unconfirmed' } }));
    await open();
    const remove = t('a11y.itemAction', { action: t('action.delete'), item: activity.kind });
    await fireEvent.press(screen.getByRole('button', { name: remove }));
    await fireEvent.press(screen.getByRole('button', { name: tActivity('activity.deleteConfirm') }));
    await waitFor(() => expect(mockActivity.setActivityDeleted).toHaveBeenCalled());
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    expect(screen.queryByText(t('error.generic'))).toBeNull();
  });
});

describe('the phone sign-in code step', () => {
  it('Android back returns to the e-mail step', async () => {
    await renderInSession(
      <SignInScreen />,
      fakeIdentity({ restoreSession: async () => ok(null as never), requestSignInCode: async () => ok(undefined) }),
      { gate: false },
    );
    await fireEvent.changeText(await screen.findByLabelText(t('auth.email.label')), session.email);
    await fireEvent.press(screen.getByRole('button', { name: t('auth.sendCode') }));
    await screen.findByLabelText(t('auth.code.label'));
    expect(state.guard?.active).toBe(true);
    await back();
    expect(screen.getByLabelText(t('auth.email.label')).props.value).toBe(session.email);
    expect(screen.queryByLabelText(t('auth.code.label'))).toBeNull();
    expect(state.guard?.active).toBe(false);
  });
});

describe('the phone reassign preview', () => {
  it('Android back returns to the selection with the choices kept', async () => {
    strength.listExerciseSessions = jest.fn(async () => ok([workout()]));
    strength.listExercises = jest.fn(async () =>
      ok([
        { id: EX, name: 'Genuflexiuni', revision: 1 },
        { id: EX2, name: 'Ramat', revision: 1 },
      ]),
    );
    await renderInSession(
      <ReassignScreen exerciseId={EX as never} sessionNoteCounts={async () => new Map()} />,
      identity(),
    );
    await fireEvent.press(await screen.findByRole('checkbox'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Ramat' }));
    await fireEvent.press(screen.getByRole('button', { name: tReassign('strength.reassign.preview') }));
    await screen.findByText(tReassign('strength.reassign.previewTitle'));
    expect(state.guard?.active).toBe(true);
    await back();
    expect(screen.queryByText(tReassign('strength.reassign.previewTitle'))).toBeNull();
    expect(screen.getByRole('checkbox').props.accessibilityState).toMatchObject({ checked: true });
    expect(state.guard?.active).toBe(false);
  });
});
