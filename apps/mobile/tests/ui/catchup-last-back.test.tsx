// planning/test-gaps.md "audit mobile W4 (L-53)": on every pushed food and strength screen the first control is Back and
// it leaves the screen. The data ports are fakes that answer "offline" unless a test supplies them.
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { ENTRY_ID, foodEntry, ports, resetFakes } from './catchup-food-mocks.ts';
import { EX, draft, strength, workout } from './catchup-strength-mocks.tsx';
import { err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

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
  newId: () => '99999999-9999-4999-8999-999999999999',
  runWithPending: async (_key: string, _input: unknown, run: (operationId: string) => unknown) =>
    run('22222222-2222-4222-8222-222222222222'),
}));
jest.mock('@reps/domain-food', () =>
  jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
);
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  strengthData: jest.requireActual('./catchup-strength-mocks.tsx').strengthData,
  // A plain object: the mock proxy would answer `then` and never resolve.
  loadActivityServer: async () => ({ listActivities: async () => ({ ok: true, value: [] }) }),
}));

import { router } from 'expo-router';
import { AnalysisScreen } from '../../src/features/food/AnalysisScreen.tsx';
import { FoodEntryDetailScreen, MissingEntry } from '../../src/features/food/EntryDetailScreen.tsx';
import { FoodEntryScreen } from '../../src/features/food/EntryScreen.tsx';
import { GoalsScreen } from '../../src/features/food/GoalsScreen.tsx';
import { MealIdeasScreen } from '../../src/features/food/MealIdeasScreen.tsx';
import { NutritionReportScreen } from '../../src/features/food/NutritionReportScreen.tsx';
import { PersonalFoodsScreen } from '../../src/features/food/PersonalFoodsScreen.tsx';
import { RepeatEntryScreen } from '../../src/features/food/RepeatEntryScreen.tsx';
import { RoutineScreen } from '../../src/features/food/RoutineScreen.tsx';
import { SavedMealScreen } from '../../src/features/food/SavedMealScreen.tsx';
import { ActiveWorkoutScreen } from '../../src/features/strength/ActiveWorkoutScreen.tsx';
import { ActivityScreen } from '../../src/features/strength/ActivityScreen.tsx';
import { CalendarScreen } from '../../src/features/strength/CalendarScreen.tsx';
import { ExerciseHistoryScreen } from '../../src/features/strength/ExerciseHistoryScreen.tsx';
import { ReassignScreen } from '../../src/features/strength/ReassignScreen.tsx';
import { ScheduleScreen } from '../../src/features/strength/ScheduleScreen.tsx';
import { SessionScreen } from '../../src/features/strength/SessionScreen.tsx';

const ID = ENTRY_ID as Uuid;
/** Back leaves by the history, or (entry detail) by going to the entry's day. */
const leaves = () => (router.back as jest.Mock).mock.calls.length + (router.navigate as jest.Mock).mock.calls.length;

const check = async (element: ReactElement) => {
  await renderInSession(element, fakeIdentity({ restoreSession: async () => ok(session) }));
  await screen.findByRole('button', { name: t('action.back') });
  await waitFor(() => expect(screen.queryByText(t('state.loading'))).toBeNull());
  const first = screen.getAllByRole('button')[0];
  expect(first?.props.accessibilityLabel).toBe(t('action.back'));
  await fireEvent.press(first as never);
  expect(leaves()).toBe(1);
};

beforeEach(() => {
  resetFakes();
  for (const key of Object.keys(strength)) Reflect.deleteProperty(strength, key);
  ports.foodData.getFoodEntry = jest.fn(async () => ok(foodEntry()));
});

describe('Back at the top of the pushed food screens', () => {
  it.each([
    ['analysis', <AnalysisScreen key="a" />],
    ['new label entry', <FoodEntryScreen key="l" mode="label" date={null} />],
    ['new energy entry', <FoodEntryScreen key="e" mode="energy" date={null} />],
    ['entry detail', <FoodEntryDetailScreen key="d" entryId={ID} />],
    ['missing entry', <MissingEntry key="m" />],
    ['goals', <GoalsScreen key="g" />],
    ['meal ideas', <MealIdeasScreen key="i" date={null} />],
    ['report', <NutritionReportScreen key="r" />],
    ['personal foods', <PersonalFoodsScreen key="p" />],
    ['repeat', <RepeatEntryScreen key="t" entryId={ID} />],
    ['routines', <RoutineScreen key="o" itemId={null} />],
    ['saved meals', <SavedMealScreen key="s" date={null} />],
  ])('%s: the first control is Back and it leaves', async (_name, element) => check(element));

  it('entry detail that cannot be read: Back is still first', async () => {
    ports.foodData.getFoodEntry = jest.fn(async () => err({ kind: 'offline' }));
    await check(<FoodEntryDetailScreen entryId={ID} />);
  });
});

describe('Back at the top of the pushed strength screens', () => {
  it.each([
    ['activity', <ActivityScreen key="a" />],
    ['calendar', <CalendarScreen key="c" month={'2026-12' as never} />],
    ['exercise history', <ExerciseHistoryScreen key="h" exerciseId={EX as Uuid} />],
    [
      'reassign',
      <ReassignScreen key="r" exerciseId={EX as Uuid} sessionNoteCounts={async () => ok(new Map()) as never} />,
    ],
    ['schedule', <ScheduleScreen key="s" />],
  ])('%s: the first control is Back and it leaves', async (_name, element) => check(element));

  it('session: the first control is Back and it leaves', async () => {
    strength.getSession = jest.fn(async () => ok(workout()));
    await check(<SessionScreen sessionId={ID} />);
    expect(screen.queryByText(t('session.missing'))).toBeNull();
  });

  it.each([
    ['active workout', ok(draft())],
    ['active workout with an unreadable draft', err({ kind: 'unreadable' })],
  ])('%s: the first control is Back and it leaves', async (_name, answer) => {
    strength.loadDraft = jest.fn(async () => answer);
    await check(<ActiveWorkoutScreen />);
  });
});
