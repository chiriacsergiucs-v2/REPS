// Tasks 912 and 759 (planning/test-gaps.md): the client-home widget views of the phone. Each shows its read, its error
// with Retry and its empty state; the Estimated 1RM chooser hands back the chosen exercise. The data ports are fakes.
import { t, formatCivilDate, formatDecimal, pluralText } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import { formatEnergy, WATER_QUICK_ML } from '@reps/domain-food';
import { addDays, civilDateAt, deviceZone, type Instant } from '@reps/shared/time';
import { fireEvent, screen } from '@testing-library/react-native';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { CATALOGUE_HOME_VIEWS } from '../../src/features/dashboard/views-catalogue.tsx';
import { MORE_HOME_VIEWS } from '../../src/features/dashboard/views-more.tsx';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: (to: unknown) => mockPush(to), navigate: jest.fn() },
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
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
const mockFood: Record<string, jest.Mock> = {};
const mockSeries = { getDailySeries: jest.fn() };
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('@reps/domain-food'),
  foodData: new Proxy({}, { get: (_t, name: string) => (mockFood[name] ??= jest.fn()) }),
  foodSeriesReads: new Proxy({}, { get: (_t, name: string) => (mockSeries as Record<string, unknown>)[name] }),
}));
const mockStrength: Record<string, jest.Mock> = {};
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_t, name: string) => (mockStrength[name] ??= jest.fn()) }),
}));
const mockCoaching = { listUnreadNotes: jest.fn(), listSessionNotes: jest.fn() };
jest.mock('@reps/domain-coaching', () => ({
  ...jest.requireActual('@reps/domain-coaching'),
  coachingData: new Proxy({}, { get: (_t, name: string) => (mockCoaching as Record<string, unknown>)[name] }),
}));

const VIEWS = { ...MORE_HOME_VIEWS, ...CATALOGUE_HOME_VIEWS };
const today = civilDateAt(new Date().toISOString() as Instant, deviceZone());
const SQUAT = '55555555-5555-4555-8555-555555555555';
const EXERCISES = [{ id: SQUAT, name: 'Genuflexiuni' }];
const workout = (id: string, sessionDate: string, loadValue: string) => ({
  id,
  sessionDate,
  confirmedAt: `${sessionDate}T10:00:00.000Z`,
  deletedAt: null,
  sets: [
    {
      id: `${id}-set`,
      exerciseId: SQUAT,
      exerciseName: 'Genuflexiuni',
      position: 1,
      loadValue,
      loadUnit: 'kg',
      reps: 5,
      excludedFromComparison: false,
    },
  ],
});
const TOTALS = { journalDate: today, lines: [{ unit: 'kcal', totalUnrounded: '1500', entryCount: 2 }] };

const open = (type: string, size: 'S' | 'M' | 'L' = 'M', config: Record<string, string> = {}) =>
  renderInSession(
    <>{VIEWS[type]?.render({ id: type, type, size, config })}</>,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );
const button = (name: string) => screen.findByRole('button', { name });
const text = (value: string) => screen.findByText(value);

beforeEach(() => {
  jest.clearAllMocks();
  mockFood.getGoals = jest.fn(async () => ok([]));
  mockFood.getFoodDay = jest.fn(async () => ok({ entries: [], totals: { journalDate: today, lines: [] } }));
  mockFood.getDayMacros = jest.fn(async () => ok({ journalDate: today, lines: [] }));
  mockFood.getWaterDay = jest.fn(async () => ok({ entries: [], totalMl: 0 }));
  mockFood.getFasts = jest.fn(async () => ok([]));
  mockFood.getNutrientTargets = jest.fn(async () => ok([]));
  mockSeries.getDailySeries.mockResolvedValue(ok([]));
  mockStrength.listSessions = jest.fn(async () => ok([]));
  mockStrength.listExerciseSessions = jest.fn(async () => ok([]));
  mockStrength.listRecentRecords = jest.fn(async () => ok([]));
  mockStrength.listExercises = jest.fn(async () => ok(EXERCISES));
  mockStrength.reminders = jest.fn(async () => ok([]));
  mockCoaching.listUnreadNotes.mockResolvedValue(ok([]));
  mockCoaching.listSessionNotes.mockResolvedValue(ok([]));
});

describe('a failed read is an error with Retry, and Retry reads again', () => {
  it.each([
    ['goals_summary', () => mockFood, 'getGoals'],
    ['water_today', () => mockFood, 'getWaterDay'],
    ['fasting', () => mockFood, 'getFasts'],
    ['last_session', () => mockStrength, 'listSessions'],
    ['workout_calendar', () => mockStrength, 'listSessions'],
    ['personal_records', () => mockStrength, 'listRecentRecords'],
    ['exercise_progress', () => mockStrength, 'listExercises'],
    ['trainer_note', () => mockCoaching, 'listUnreadNotes'],
    ['nutrients_vs_targets', () => mockFood, 'getNutrientTargets'],
    ['week_calories', () => mockSeries, 'getDailySeries'],
    ['repeat_recent', () => mockFood, 'getFoodDay'],
    ['exercise_reminders', () => mockStrength, 'reminders'],
  ] as const)('%s', async (type, port, name) => {
    const read = (port() as Record<string, jest.Mock>)[name] as jest.Mock;
    read.mockResolvedValue(err({ kind: 'offline' }));
    await open(type);
    const retry = await button(t('action.retry'));
    const reads = read.mock.calls.length;
    await fireEvent.press(retry);
    expect(read.mock.calls.length).toBeGreaterThan(reads);
  });
});

describe('the nine catalogue widgets', () => {
  it('goals: unset, then the energy and protein against the goal', async () => {
    const first = await open('goals_summary');
    expect(await text(tWidgets('widgets.goals.unset'))).toBeTruthy();
    await first.unmount();
    mockFood.getGoals?.mockResolvedValue(
      ok([
        {
          effectiveFrom: '2026-01-01',
          setBy: session.accountId,
          clientId: session.accountId,
          energy: { value: '2000', unit: 'kcal' },
          proteinG: '150',
          fatG: null,
          carbohydrateG: null,
        },
      ]),
    );
    mockFood.getFoodDay?.mockResolvedValue(ok({ entries: [], totals: TOTALS }));
    mockFood.getDayMacros?.mockResolvedValue(
      ok({ journalDate: today, lines: [{ macro: 'protein', total: '80', entriesWithValue: 2, entriesWithout: 0 }] }),
    );
    await open('goals_summary');
    const against = tWidgets('widgets.goals.of', { goal: formatDecimal('2000' as never), unit: 'kcal' });
    expect(await text(`${formatEnergy('1500' as never)} ${against}`)).toBeTruthy();
    expect(screen.getByText('80 g / 150 g')).toBeTruthy();
    expect(screen.getAllByText(tWidgets('widgets.goals.unknown'))).toHaveLength(2);
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('widgets.goals.open') }));
    expect(mockPush).toHaveBeenCalledWith('/food/goals');
  });

  it('water: the empty day offers the quick amounts', async () => {
    await open('water_today');
    expect(await text(t('food.water.empty'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('food.water.quick', { ml: String(WATER_QUICK_ML[0]) }) })).toBeTruthy();
  });

  it('fasting: no fast yet offers a start', async () => {
    await open('fasting');
    expect(await text(t('food.fasting.empty'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('food.fasting.start') })).toBeTruthy();
  });

  it('add food: opens the add screen on today without writing', async () => {
    await open('add_food');
    await fireEvent.press(await button(tWidgets('widgets.addFood.action')));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/food/label', params: { date: today } });
  });

  it('last session: empty, then the newest one and its link', async () => {
    const first = await open('last_session');
    expect(await text(tWidgets('widgets.sessions.empty'))).toBeTruthy();
    await first.unmount();
    mockStrength.listSessions?.mockResolvedValue(ok([workout('s1', '2026-12-07', '100')]));
    await open('last_session');
    const summary = tWidgets('widgets.last.summary', { exercises: '1', sets: '1' });
    expect(await text(`${formatCivilDate('2026-12-07' as typeof today, 'dayMonth')} ${summary}`)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('widgets.last.open') }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/strength/session/[sessionId]', params: { sessionId: 's1' } });
  });

  it('calendar: counts this week and names the trained days', async () => {
    const first = await open('workout_calendar');
    expect(await text(`0 ${pluralText(tWidgets('widgets.calendar.week'), 0)}`)).toBeTruthy();
    await first.unmount();
    mockStrength.listSessions?.mockResolvedValue(ok([workout('s1', today, '100')]));
    await open('workout_calendar', 'L');
    expect(await text(`1 ${pluralText(tWidgets('widgets.calendar.week'), 1)}`)).toBeTruthy();
    expect(
      screen.getByText(tWidgets('widgets.calendar.done', { day: formatCivilDate(today, 'dayMonth') })),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('widgets.calendar.open') }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/strength/calendar', params: {} });
  });

  it('records: empty, then the heaviest load that opens the exercise history', async () => {
    const first = await open('personal_records');
    expect(await text(tWidgets('widgets.records.empty'))).toBeTruthy();
    await first.unmount();
    const best = { sessionId: 's1', sessionDate: '2026-12-07', setId: 'set1', loadValue: '100', loadUnit: 'kg' };
    mockStrength.listRecentRecords?.mockResolvedValue(ok([{ id: SQUAT, best }]));
    await open('personal_records');
    expect(mockStrength.listRecentRecords).toHaveBeenLastCalledWith(3);
    await fireEvent.press(await screen.findByRole('button', { name: /^Genuflexiuni 100 kg/ }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/strength/exercise/[exerciseId]',
      params: { exerciseId: SQUAT },
    });
  });

  it('progress: empty, then the estimates of the chosen period', async () => {
    const first = await open('exercise_progress', 'L');
    expect(await text(tWidgets('widgets.sessions.empty'))).toBeTruthy();
    await first.unmount();
    mockStrength.listSessions?.mockResolvedValue(
      ok([workout('s2', today, '100'), workout('s1', addDays(today, -60), '91')]),
    );
    await open('exercise_progress', 'L');
    expect(await text(formatDecimal('116.67' as never, 1))).toBeTruthy();
    expect(screen.getByText(formatDecimal('106.17' as never, 1))).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Genuflexiuni' })).toBeSelected();
    await fireEvent.press(screen.getByRole('button', { name: '4 săptămâni' }));
    expect(screen.queryByText(formatDecimal('106.17' as never, 1))).toBeNull();
    expect(screen.getByText(formatDecimal('116.67' as never, 1))).toBeTruthy();
  });

  it('trainer note: none, then a link to the unread one', async () => {
    const first = await open('trainer_note');
    expect(await text(tWidgets('widgets.note.none'))).toBeTruthy();
    await first.unmount();
    mockCoaching.listUnreadNotes.mockResolvedValue(ok([{ sessionId: 's9' }]));
    await open('trainer_note');
    await fireEvent.press(await button(tWidgets('widgets.note.open')));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/strength/session/[sessionId]', params: { sessionId: 's9' } });
  });
});

describe('the additional client widgets', () => {
  it('nutrients: without targets offers to set them', async () => {
    await open('nutrients_vs_targets');
    expect(await text(tWidgets('widgets.nutrients.empty'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: tWidgets('widgets.nutrients.set') }));
    expect(mockPush).toHaveBeenCalledWith('/food/goals');
  });

  it('week energy: empty, then the values listed under the line', async () => {
    const first = await open('week_calories');
    expect(await text(tWidgets('widgets.week.empty'))).toBeTruthy();
    await first.unmount();
    mockSeries.getDailySeries.mockResolvedValue(
      ok([{ totals: { journalDate: today, lines: [{ unit: 'kcal', totalUnrounded: '1850.4', entryCount: 1 }] } }]),
    );
    await open('week_calories');
    expect(await text(formatDecimal('1850.4' as never, 0))).toBeTruthy();
    expect(screen.getByText(formatCivilDate(today, 'dayMonth'))).toBeTruthy();
  });

  it('repeat: empty, then the newest entry of today', async () => {
    const first = await open('repeat_recent');
    expect(await text(tWidgets('widgets.repeat.empty'))).toBeTruthy();
    await first.unmount();
    mockFood.getFoodDay?.mockResolvedValue(
      ok({
        entries: [
          { id: 'e1', foodName: 'Ovăz' },
          { id: 'e2', foodName: null },
        ],
        totals: TOTALS,
      }),
    );
    await open('repeat_recent');
    await fireEvent.press(
      await button(tWidgets('widgets.repeat.action', { food: tWidgets('widgets.repeat.unnamed') })),
    );
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/food/repeat', params: { id: 'e2' } });
  });

  it('quick energy: opens the energy form on today', async () => {
    await open('quick_energy');
    await fireEvent.press(await button(tWidgets('widgets.energy.action')));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/food/energy', params: { date: today } });
  });

  it('reminders: empty, then only the live ones with the exercise name', async () => {
    const first = await open('exercise_reminders');
    expect(await text(tWidgets('widgets.reminders.empty'))).toBeTruthy();
    await first.unmount();
    mockStrength.reminders?.mockResolvedValue(
      ok([
        { exerciseId: SQUAT, body: 'spatele drept', deletedAt: null },
        { exerciseId: 'gone', body: 'vechi', deletedAt: '2026-12-01T00:00:00.000Z' },
      ]),
    );
    await open('exercise_reminders');
    expect(await text('Genuflexiuni spatele drept')).toBeTruthy();
    expect(screen.queryByText(/vechi/)).toBeNull();
  });

  it('recent notes: empty, then the newest note of the session and its link', async () => {
    const first = await open('recent_trainer_notes');
    expect(await text(tWidgets('widgets.notes.empty'))).toBeTruthy();
    await first.unmount();
    const note = (body: string) => ({
      body,
      authorName: 'Dan',
      authorEmail: 'dan@exemplu.ro',
      firstPublishedAt: '2026-12-07T10:00:00.000Z',
    });
    mockCoaching.listUnreadNotes.mockResolvedValue(ok([{ sessionId: 's1' }]));
    mockCoaching.listSessionNotes.mockResolvedValue(ok([note('veche'), note('nouă')]));
    await open('recent_trainer_notes');
    expect(await text(tWidgets('widgets.notes.item', { author: 'Dan', body: 'nouă' }))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /Dan, / }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/strength/session/[sessionId]', params: { sessionId: 's1' } });
  });

  it('estimated 1RM: unset without a choice, none without a set, then the best estimate', async () => {
    const unset = await open('estimated_1rm');
    expect(await text(tWidgets('widgets.oneRm.unset'))).toBeTruthy();
    await unset.unmount();
    const none = await open('estimated_1rm', 'M', { exerciseId: SQUAT });
    expect(await text(tWidgets('widgets.oneRm.none'))).toBeTruthy();
    await none.unmount();
    mockStrength.listExerciseSessions?.mockResolvedValue(ok([workout('s1', '2026-12-07', '100')]));
    await open('estimated_1rm', 'M', { exerciseId: SQUAT });
    expect(await text(`Genuflexiuni ${formatDecimal('116.67' as never)} kg`)).toBeTruthy();
    expect(screen.getByText(t('exerciseHistory.estimate', { model: 'Epley', version: 'v1' }))).toBeTruthy();
  });

  const choose = (onPick: (config: Record<string, string>) => void) =>
    renderInSession(
      <>{VIEWS.estimated_1rm?.configure?.(onPick)}</>,
      fakeIdentity({ restoreSession: async () => ok(session) }),
    );

  it('the 1RM chooser hands back the chosen exercise', async () => {
    const onPick = jest.fn();
    await choose(onPick);
    await fireEvent.press(await button('Genuflexiuni'));
    expect(onPick).toHaveBeenCalledWith({ exerciseId: SQUAT });
  });

  it('the 1RM chooser says when there is no exercise', async () => {
    mockStrength.listExercises?.mockResolvedValue(ok([]));
    await choose(jest.fn());
    expect(await text(tWidgets('widgets.oneRm.noExercises'))).toBeTruthy();
  });
});
