// D-729 catch-up, food day: refocus read (Task 777), day order and dashboard actions (Audit L-45, L-48), loaded days
// cleared on sign-out and expiry, and failed target or water reads (Task 877).
import { t } from '@reps/i18n';
import { tW2Mobile } from '@reps/i18n/w2mobile';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { DAY, focusAgain, foodDay, ports, resetFakes, state } from './catchup-food-mocks.ts';

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-food-mocks.ts');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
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
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);
const mockStrength = { loadDraft: jest.fn(), startDraft: jest.fn() };
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: new Proxy({}, { get: (_t, name: string) => (mockStrength as Record<string, unknown>)[name] }),
}));

import { router } from 'expo-router';
import { CLIENT_HOME_VIEWS } from '../../src/features/dashboard/views.tsx';
import { TargetProgress } from '../../src/features/food/DaySections.tsx';
import { FoodDayScreen } from '../../src/features/food/DayScreen.tsx';
import { loadedDays } from '../../src/features/food/loaded-days.ts';
import { WaterSection } from '../../src/features/food/WaterSection.tsx';
import { useSession } from '../../src/session/session.tsx';

const food = ports.foodData;
const identity = (over = {}) => fakeIdentity({ restoreSession: async () => ok(session), ...over });
const water = (totalMl = 0) => ({ date: DAY, entries: [], totalMl });
const target = (nutrient: string, amount: string, unit: string) => ({
  id: nutrient,
  nutrient,
  amount,
  unit,
  weekday: null,
  effectiveFrom: '2020-01-01',
});

beforeEach(() => {
  resetFakes();
  loadedDays.clear();
  food.getFoodDay = jest.fn(async () => ok(foodDay()));
  food.getGoals = jest.fn(async () => ok([]));
  food.getNutrientTargets = jest.fn(async () => ok([]));
  food.getDayNutrients = jest.fn(async () => ok({ journalDate: DAY, lines: [] }));
  food.getWaterDay = jest.fn(async () => ok(water()));
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok([]));
});

describe('food day refocus (Task 777)', () => {
  it('reads the day once on the first focus and again on the next one', async () => {
    await renderInSession(<FoodDayScreen date={null} onDate={jest.fn()} />, identity());
    expect(await screen.findByText('Iaurt')).toBeTruthy();
    expect(food.getFoodDay).toHaveBeenCalledTimes(1);
    food.getFoodDay?.mockResolvedValue(ok(foodDay([])));
    await focusAgain();
    await waitFor(() => expect(food.getFoodDay).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(t('food.day.empty'))).toBeTruthy();
  });
});

describe('food day order (Audit L-45)', () => {
  it('puts the entries after the add controls and before the goals and other links', async () => {
    await renderInSession(<FoodDayScreen date={null} onDate={jest.fn()} />, identity());
    await screen.findByText('Iaurt');
    // The pull-to-refresh element is a prop of the list, not part of the tree's order.
    const tree = JSON.stringify(screen.toJSON(), (key, value: unknown) =>
      key === 'refreshControl' ? undefined : value,
    );
    const at = (text: string) => {
      const index = tree.indexOf(JSON.stringify(text));
      expect(index).toBeGreaterThan(-1);
      return index;
    };
    expect(at(t('food.add.label'))).toBeLessThan(at('Iaurt'));
    expect(at(t('food.add.energyOnly'))).toBeLessThan(at('Iaurt'));
    expect(at('Iaurt')).toBeLessThan(at(t('food.goals.link')));
    expect(at('Iaurt')).toBeLessThan(at(t('food.report.title')));
  });
});

describe('dashboard actions (Audit L-48)', () => {
  const view = (type: string) => CLIENT_HOME_VIEWS[type]?.render({} as never) as React.ReactElement;
  const draft = (over: Record<string, unknown> = {}) => ({ status: 'active', finishOperationId: null, ...over });

  it('offers to add food for today and to open the day', async () => {
    await renderInSession(view('food_today'), identity());
    await fireEvent.press(await screen.findByRole('button', { name: t('journal.addFood') }));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/food/label' }));
  });
  it('starts a workout when there is no draft', async () => {
    mockStrength.loadDraft.mockResolvedValue(ok(null));
    mockStrength.startDraft.mockResolvedValue(ok(draft()));
    await renderInSession(view('workout_start'), identity());
    await fireEvent.press(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/strength/active'));
    expect(mockStrength.startDraft).toHaveBeenCalledTimes(1);
  });
  it('resumes a draft in progress and starts nothing', async () => {
    mockStrength.loadDraft.mockResolvedValue(ok(draft()));
    await renderInSession(view('workout_start'), identity());
    await fireEvent.press(await screen.findByRole('button', { name: t('journal.resumeWorkout') }));
    expect(router.push).toHaveBeenCalledWith('/strength/active');
    expect(mockStrength.startDraft).not.toHaveBeenCalled();
  });
  it.each([{ status: 'unconfirmed' }, { finishOperationId: 'op' }])(
    'sends a draft being finished (%o) to the Workouts tab, not to the active screen',
    async (over) => {
      mockStrength.loadDraft.mockResolvedValue(ok(draft(over)));
      await renderInSession(view('workout_start'), identity());
      await fireEvent.press(await screen.findByRole('button', { name: t('nav.workouts') }));
      expect(screen.queryByRole('button', { name: t('journal.resumeWorkout') })).toBeNull();
      expect(router.push).not.toHaveBeenCalledWith('/strength/active');
    },
  );
});

describe('loaded food days at the end of a session (Task 877)', () => {
  let api: ReturnType<typeof useSession>;
  function Gate() {
    api = useSession();
    return api.account ? <FoodDayScreen date={DAY as never} onDate={jest.fn()} /> : <Text>out</Text>;
  }

  it.each(['sign-out', 'expiry'] as const)('after %s an offline day says it was not loaded', async (how) => {
    let watch: (value: null) => void = () => undefined;
    await renderInSession(
      <Gate />,
      identity({
        signOut: jest.fn(async () => ok(null)) as never,
        watchSession: ((listener: (value: null) => void) => {
          watch = listener;
          return () => undefined;
        }) as never,
      }),
      { gate: false },
    );
    expect(await screen.findByText('Iaurt')).toBeTruthy();
    await act(async () => {
      if (how === 'sign-out') await api.signOut();
      else watch(null);
    });
    expect(await screen.findByText('out')).toBeTruthy();
    food.getFoodDay?.mockResolvedValue(err({ kind: 'offline' }));
    await act(async () => api.signedIn(session));
    expect(await screen.findByText(t('food.day.offlineNotLoaded'))).toBeTruthy();
    expect(screen.queryByText('Iaurt')).toBeNull();
  });
});

describe('TargetProgress failed reads (Task 877)', () => {
  const props = { date: DAY as never, accountId: ACCOUNT_ID, reloadKey: 0 };
  const values = (nutrient: 'water' | 'fibre', amount: string, unit: 'ml' | 'g') => ({
    nutrient: t(`food.nutrient.${nutrient}`),
    target: amount,
    unit: t(unit === 'ml' ? 'food.measure.ml' : 'food.measure.g'),
  });
  beforeEach(() => {
    food.getNutrientTargets = jest.fn(async () => ok([target('water', '2000', 'ml'), target('fibre', '30', 'g')]));
  });

  it('says a failed water read is unread, never 0 ml', async () => {
    food.getWaterDay = jest.fn(async () => err({ kind: 'invalid' }));
    await renderInSession(<TargetProgress {...props} />, identity());
    expect(
      await screen.findByText(tW2Mobile('food.progress.targetUnread', values('water', '2.000', 'ml'))),
    ).toBeTruthy();
    expect(
      screen.queryByText(t('food.progress.target', { ...values('water', '2.000', 'ml'), logged: '0' })),
    ).toBeNull();
  });
  it('says a failed nutrients read is unread, never "not entered"', async () => {
    food.getDayNutrients = jest.fn(async () => err({ kind: 'invalid' }));
    await renderInSession(<TargetProgress {...props} />, identity());
    expect(await screen.findByText(tW2Mobile('food.progress.targetUnread', values('fibre', '30', 'g')))).toBeTruthy();
    expect(
      screen.queryByText(t('food.progress.targetNone', { ...values('fibre', '30', 'g'), logged: '0' })),
    ).toBeNull();
  });
  it('shows an error for a failed targets read and reads again on retry', async () => {
    food.getNutrientTargets = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(ok([target('fibre', '30', 'g')]));
    await renderInSession(<TargetProgress {...props} />, identity());
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('action.retry') }));
    expect(
      await screen.findByText(t('food.progress.targetNone', { ...values('fibre', '30', 'g'), logged: '0' })),
    ).toBeTruthy();
    expect(screen.queryByText(t('error.generic'))).toBeNull();
  });
  it('shows an error with retry for a failed water read in the water section', async () => {
    food.getWaterDay = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'invalid' }))
      .mockResolvedValue(ok(water()));
    await renderInSession(
      <WaterSection date={DAY as never} accountId={ACCOUNT_ID} onChanged={jest.fn()} />,
      identity(),
    );
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(t('food.water.empty'))).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(t('food.water.empty'))).toBeTruthy();
    expect(state.online).toBe(true);
  });
});
