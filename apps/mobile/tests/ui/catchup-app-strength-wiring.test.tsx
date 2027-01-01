// Test catch-up (planning/test-gaps.md: Task 786, the four strength screens wired to the keyed useLoad; Task 881, the
// calendar's month change). Only the reads are under test, so the strength data port is a fake that records its calls.
import { t } from '@reps/i18n';
import type { CivilMonth } from '@reps/shared/time';
import { act, screen, waitFor } from '@testing-library/react-native';
import { useState } from 'react';
import { refocus } from './catchup-app-focus.ts';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), setParams: jest.fn(), canGoBack: () => true },
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
  usePreventRemove: jest.fn(),
  useNavigation: () => ({ dispatch: jest.fn() }),
  useFocusEffect: (effect: () => undefined) => jest.requireActual('./catchup-app-focus.ts').useFocusEffect(effect),
}));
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
const mockStrength: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_t, name: string) => (mockStrength[name] ??= jest.fn()) }),
  backendScheduleServer: { readWeekSchedule: jest.fn() },
}));

import { CalendarScreen } from '../../src/features/strength/CalendarScreen.tsx';
import { ExerciseHistoryScreen } from '../../src/features/strength/ExerciseHistoryScreen.tsx';
import { ReassignScreen } from '../../src/features/strength/ReassignScreen.tsx';
import { SessionScreen } from '../../src/features/strength/SessionScreen.tsx';

const ID = '66666666-6666-4666-8666-666666666666' as never;
const MARCH = '2026-03' as CivilMonth;
const APRIL = '2026-04' as CivilMonth;
const offline = async () => err({ kind: 'offline' });
const identity = () => fakeIdentity({ restoreSession: async () => ok(session) });

beforeEach(() => {
  jest.clearAllMocks();
  for (const name of ['calendarDays', 'listSessions', 'listExerciseSessions', 'listExercises', 'getSession']) {
    mockStrength[name] = jest.fn(offline);
  }
});

describe('strength screens on the focus-aware useLoad', () => {
  it.each([
    ['calendar', () => <CalendarScreen month={MARCH} />, 'calendarDays'],
    ['exercise history', () => <ExerciseHistoryScreen exerciseId={ID} />, 'listExerciseSessions'],
    ['reassign', () => <ReassignScreen exerciseId={ID} sessionNoteCounts={async () => null} />, 'listExerciseSessions'],
    ['session', () => <SessionScreen sessionId={ID} />, 'getSession'],
  ])('the %s screen reads again when it comes back into focus', async (_name, element, read) => {
    await renderInSession(element(), identity());
    await waitFor(() => expect(mockStrength[read]).toHaveBeenCalled());
    const before = mockStrength[read]?.mock.calls.length ?? 0;
    await refocus();
    expect(mockStrength[read]?.mock.calls.length).toBeGreaterThan(before);
  });
});

describe('a cut read on the calendar and reassign screens', () => {
  it.each([
    ['calendar', () => <CalendarScreen month={MARCH} />, 'calendarDays'],
    ['reassign', () => <ReassignScreen exerciseId={ID} sessionNoteCounts={async () => null} />, 'listExerciseSessions'],
  ])('%s says the list is too long', async (_name, element, read) => {
    mockStrength.listExercises = jest.fn(async () => ok([{ id: ID, name: 'Genuflexiuni', revision: 1 }]));
    mockStrength[read] = jest.fn(async () => err({ kind: 'truncated' }));
    await renderInSession(element(), identity());
    expect(await screen.findByText(t('state.truncated'))).toBeTruthy();
  });
});

describe('calendar labels', () => {
  it('names each weekday header in full, though it shows the short name', async () => {
    mockStrength.calendarDays = jest.fn(async () => ok([]));
    await renderInSession(<CalendarScreen month={MARCH} />, identity());
    for (const name of ['luni', 'duminică']) expect(await screen.findByLabelText(name)).toBeTruthy();
  });
});

describe('calendar month change', () => {
  it("reads the new month and never shows the old month's marks", async () => {
    let release: (value: unknown) => void = () => undefined;
    mockStrength.calendarDays = jest.fn((month: string) =>
      month === MARCH
        ? Promise.resolve(ok([{ date: '2026-03-10', sessionCount: 1 }]))
        : new Promise((resolve) => (release = resolve)),
    );
    let show: (month: CivilMonth) => void = () => undefined;
    function Shown() {
      const [month, setMonth] = useState(MARCH);
      show = setMonth;
      return <CalendarScreen month={month} />;
    }
    await renderInSession(<Shown />, identity());
    const marked = t('calendar.dayCount', { date: '10 martie', n: '1' });
    expect(await screen.findByRole('button', { name: new RegExp(marked.slice(0, 9)) })).toBeTruthy();
    expect(mockStrength.calendarDays).toHaveBeenLastCalledWith(MARCH);

    await act(async () => show(APRIL));
    expect(mockStrength.calendarDays).toHaveBeenLastCalledWith(APRIL);
    expect(screen.queryByRole('grid')).toBeNull();
    expect(screen.getByText(t('state.loading'))).toBeTruthy();
    await act(async () => release(ok([])));
    expect(screen.getByRole('button', { name: '10 aprilie' })).toBeTruthy();
    expect(screen.queryByText(t('calendar.emptyMonth'))).toBeTruthy();
  });
});
