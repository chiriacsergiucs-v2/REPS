// planning/test-gaps.md audit batch B016, phone parts: a failed day totals read shows retry and no old totals (P1-21),
// two taps on the typed water add store one entry (P1-39), a second refused submit speaks again and focuses the first
// invalid field (P5-34), the prefill date is visible on a filled field (P5-37), the empty activities list says the next
// step (P5-55).
import { t } from '@reps/i18n';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { DAY, deferred, foodDay, ports, resetFakes } from './catchup-food-mocks.ts';
import { EX, draft, strength } from './catchup-strength-mocks.tsx';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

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

import { MacroTotals } from '../../src/features/food/DaySections.tsx';
import { WaterSection } from '../../src/features/food/WaterSection.tsx';
import { SignInScreen } from '../../src/features/identity/SignInScreen.tsx';
import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';
import { ActivitySourceScreen } from '../../src/features/transfer/activity-source-screen.tsx';

const identity = () => fakeIdentity({ restoreSession: async () => ok(session) });

beforeEach(() => {
  resetFakes();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
});

describe('phone day totals after a failed read', () => {
  it('shows retry and none of the old totals, then reads again', async () => {
    const macros = {
      journalDate: DAY,
      lines: [{ macro: 'protein', total: '50', entriesWithValue: 1, entriesWithout: 0 }],
    };
    ports.foodData.getDayMacros = jest
      .fn()
      .mockResolvedValueOnce(ok(macros))
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(ok(macros));
    const totals = (foodDay() as unknown as { totals: never }).totals;
    let reread: () => void = () => undefined;
    function Totals() {
      const [reloadKey, setReloadKey] = useState(0);
      reread = () => setReloadKey(1);
      return <MacroTotals date={DAY as never} accountId={ACCOUNT_ID} reloadKey={reloadKey} totals={totals} />;
    }
    await renderInSession(<Totals />, identity());
    const heading = t('food.day.macros.section');
    expect(await screen.findByText(heading)).toBeTruthy();
    await act(async () => reread());
    expect(await screen.findByRole('button', { name: t('action.retry') })).toBeTruthy();
    expect(screen.queryByText(heading)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(heading)).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
  });
});

describe('the typed water add on the phone', () => {
  it('two taps before the answer store one entry', async () => {
    const saved = deferred<unknown>();
    ports.foodData.getWaterDay = jest.fn(async () => ok({ date: DAY, entries: [], totalMl: 0 }));
    ports.foodData.saveWaterEntry = jest.fn(() => saved.promise);
    await renderInSession(
      <WaterSection date={DAY as never} accountId={ACCOUNT_ID} onChanged={jest.fn()} />,
      identity(),
    );
    await fireEvent.changeText(await screen.findByLabelText(t('food.water.amount')), '330');
    const add = screen.getByRole('button', { name: t('food.water.add') });
    await fireEvent.press(add);
    await fireEvent.press(add);
    await act(async () => saved.resolve(ok({})));
    expect(ports.foodData.saveWaterEntry).toHaveBeenCalledTimes(1);
  });
});

describe('a refused submit on the phone', () => {
  it('speaks and focuses the field again on the second attempt', async () => {
    const speak = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    const focus = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent');
    await renderInSession(<SignInScreen />, fakeIdentity({ restoreSession: async () => ok(null as never) }), {
      gate: false,
    });
    const send = await screen.findByRole('button', { name: t('auth.sendCode') });
    await fireEvent.press(send);
    await waitFor(() => expect(speak).toHaveBeenCalledTimes(1));
    await fireEvent.press(send);
    await waitFor(() => expect(speak).toHaveBeenCalledTimes(2));
    expect(speak.mock.calls[1]?.[0]).toBe(t('auth.email.invalid'));
    expect(focus.mock.calls.filter((c) => c[1] === 'focus')).toHaveLength(2);
  });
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
