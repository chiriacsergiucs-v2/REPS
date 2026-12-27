// planning/test-gaps.md audit batch B016, phone parts: the prefill date is visible on a filled field (P5-37) and the
// empty activities list says the next step (P5-55).
import { t } from '@reps/i18n';
import { fireEvent, screen } from '@testing-library/react-native';
import { resetFakes } from './catchup-food-mocks.ts';
import { EX, draft, strength } from './catchup-strength-mocks.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  ...jest.requireActual('./catchup-strength-mocks.tsx').transfer(),
  activityData: {
    listActivities: async () => ({ ok: true, value: [] }),
    listPreferences: async () => ({ ok: true, value: [] }),
  },
}));
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
}));

import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';
import { ActivitySourceScreen } from '../../src/features/transfer/activity-source-screen.tsx';

const identity = () => fakeIdentity({ restoreSession: async () => ok(session) });

beforeEach(() => {
  resetFakes();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
});

describe('the prefill help on the phone', () => {
  it('shows where the filled values come from', async () => {
    strength.loadDraft = jest.fn(async () => ok(draft()));
    strength.saveDraft = jest.fn(async () => ok(undefined));
    strength.listExercises = jest.fn(async () => ok([{ id: EX, name: 'Genuflexiuni', revision: 1 }]));
    strength.restTimers = jest.fn(async () => ok([]));
    strength.reminders = jest.fn(async () => ok([]));
    strength.equipment = jest.fn(async () => ok(null));
    strength.resumePrefill = jest.fn(async () => ({
      loadValue: '80',
      loadUnit: 'kg',
      reps: 6,
      from: { kind: 'previous_session', sessionDate: '2026-12-10' },
    }));
    await renderInSession(<ActiveWorkoutScreen />, identity());
    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(t('active.addSet')) }));
    const prefix = t('active.prefillFrom', { date: '' }).trim();
    expect(await screen.findByText(new RegExp(`^${prefix}.*10`))).toBeTruthy();
    expect(screen.getByLabelText(t('set.load')).props.value).toBe('80');
  });
});

describe('the empty activities list on the phone', () => {
  it('says the next step', async () => {
    await renderInSession(<ActivitySourceScreen />, identity());
    expect(await screen.findByText(t('activitySource.list.empty'))).toBeTruthy();
    expect(screen.getByText(t('activitySource.list.emptyPhone'))).toBeTruthy();
  });
});
