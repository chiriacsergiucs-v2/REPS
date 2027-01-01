// planning/test-gaps.md, audit batch B039: the calendar drops the chosen day on a month change (P1-65) and a second Undo
// after a stale revision sends the current revision (P1-66). Strength screens; the data port is a fake.
import { formatCivilDate, t } from '@reps/i18n';
import type { CivilDate, CivilMonth } from '@reps/shared/time';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
  return {
    router,
    useRouter: () => router,
    usePreventRemove: jest.fn(),
    useNavigation: () => ({ dispatch: jest.fn() }),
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
jest.mock('../../src/platform/journal.ts', () => ({
  pendingKey: (...parts: string[]) => parts.join(':'),
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
const mockStrength: Record<string, jest.Mock> = {};
const mockOffline = async () => ({ ok: false, error: { kind: 'offline' } });
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_t, name: string) => (mockStrength[name] ??= jest.fn(mockOffline)) }),
}));

import { CalendarScreen } from '../../src/features/strength/CalendarScreen.tsx';
import { SessionScreen } from '../../src/features/strength/SessionScreen.tsx';

const open = (ui: React.ReactElement) => renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session) }));

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockStrength)) Reflect.deleteProperty(mockStrength, key);
});

describe('calendar month change (P1-65)', () => {
  it('shows no chosen day in another month, nor on the way back', async () => {
    mockStrength.calendarDays = jest.fn(async (month: string) =>
      ok(month === '2026-03' ? [{ date: '2026-03-10', sessionCount: 2 }] : []),
    );
    mockStrength.listSessions = jest.fn(async () => ok([]));
    let show: (month: CivilMonth) => void = () => undefined;
    function Shown() {
      const [month, setMonth] = useState('2026-03' as CivilMonth);
      show = setMonth;
      return <CalendarScreen month={month} />;
    }
    await open(<Shown />);
    await fireEvent.press(await screen.findByRole('button', { name: /^10 martie/ }));
    const chosen = formatCivilDate('2026-03-10' as CivilDate, 'long');
    expect(await screen.findByText(chosen)).toBeTruthy();
    expect(await screen.findByText(t('calendar.noLogged'))).toBeTruthy();

    await act(async () => show('2026-04' as CivilMonth));
    expect(screen.queryByText(chosen)).toBeNull();
    expect(screen.queryByText(t('calendar.noLogged'))).toBeNull();

    await act(async () => show('2026-03' as CivilMonth));
    const day = await screen.findByRole('button', { name: /^10 martie/ });
    expect(day.props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.queryByText(chosen)).toBeNull();
  });
});

describe('Undo of a deleted session after a stale revision (P1-66)', () => {
  it('sends the current revision on the second press', async () => {
    const workout = {
      id: 'w1',
      clientId: 'c1',
      sessionDate: '2026-12-10',
      source: 'logged',
      confirmedAt: '2026-12-10T10:00:00.000Z',
      revision: 1,
      deletedAt: null,
      sets: [
        {
          id: 's1',
          exerciseId: '88888888-8888-4888-8888-888888888888',
          position: 1,
          loadValue: '100',
          loadUnit: 'kg',
          reps: 5,
          exerciseName: 'Genuflexiuni',
          excludedFromComparison: false,
        },
      ],
    };
    mockStrength.getSession = jest.fn(async () => ok(workout));
    mockStrength.setSessionDeleted = jest
      .fn()
      .mockResolvedValueOnce(ok({ ...workout, revision: 2, deletedAt: '2026-12-11T00:00:00.000Z' }))
      .mockResolvedValueOnce(err({ kind: 'stale_revision', currentRevision: 7 }))
      .mockResolvedValue(ok({ ...workout, revision: 8 }));
    await open(<SessionScreen sessionId={'w1' as never} />);
    await fireEvent.press(await screen.findByRole('button', { name: t('session.delete') }));
    await fireEvent.press(screen.getByRole('button', { name: t('action.delete') }));
    await fireEvent.press(await screen.findByRole('button', { name: t('action.undoDelete') }));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(mockStrength.setSessionDeleted).toHaveBeenCalledTimes(3));
    expect(mockStrength.setSessionDeleted?.mock.calls[1]?.[0]).toMatchObject({ baseRevision: 2, deleted: false });
    expect(mockStrength.setSessionDeleted?.mock.calls[2]?.[0]).toMatchObject({ baseRevision: 7, deleted: false });
    expect(await screen.findByRole('button', { name: 'Genuflexiuni' })).toBeTruthy();
  });
});
