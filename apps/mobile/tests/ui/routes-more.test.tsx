// Task 750 (D-729 catch-up): the thin route files of the strength, clients, import and export routes, and the helpers of
// `features/routes.ts`. The screens are replaced by markers, so the tests assert what the route file passes to them.
import { render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

let mockParams: Record<string, string | undefined> = {};
let mockNow = '2026-12-17T10:00:00.000Z';
jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    replace: jest.fn(),
    navigate: jest.fn(),
    back: jest.fn(),
    setParams: jest.fn(),
    canGoBack: jest.fn(() => true),
  },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('../../src/features/journal-context.ts', () => ({
  nowInstant: () => mockNow,
  deviceZone: () => 'UTC',
}));
jest.mock('../../src/features/strength/CalendarScreen.tsx', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { CalendarScreen: ({ month }: { month: string }) => <MockText>{`calendar:${month}`}</MockText> };
});
jest.mock('../../src/features/strength/ActivityScreen.tsx', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { ActivityScreen: () => <MockText>activity-screen</MockText> };
});
jest.mock('../../src/features/strength/ActiveWorkoutScreen.tsx', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return { ActiveWorkoutScreen: () => <MockText>active-screen</MockText> };
});
jest.mock('../../src/features/coaching/index.ts', () => ({
  ClientsScreen: () => null,
  ClientScreen: () => null,
  ClientFoodDayScreen: () => null,
  ClientSessionScreen: () => null,
}));
jest.mock('../../src/features/transfer/index.ts', () => ({
  FileScreen: () => null,
  ColumnsScreen: () => null,
  ExercisesScreen: () => null,
  PreviewScreen: () => null,
  ResultScreen: () => null,
  ExportScreen: () => null,
}));

import CalendarRoute from '../../app/(app)/strength/calendar.tsx';
import ActivityRoute from '../../app/(app)/strength/activity.tsx';
import ActiveRoute from '../../app/(app)/strength/active.tsx';
import ClientsRoute from '../../app/(app)/clients/index.tsx';
import ClientRoute from '../../app/(app)/clients/[relationshipId]/index.tsx';
import ClientFoodRoute from '../../app/(app)/clients/[relationshipId]/food.tsx';
import ClientSessionRoute from '../../app/(app)/clients/[relationshipId]/session/[sessionId].tsx';
import ImportFileRoute from '../../app/(app)/import/index.tsx';
import ImportColumnsRoute from '../../app/(app)/import/columns.tsx';
import ImportExercisesRoute from '../../app/(app)/import/exercises.tsx';
import ImportPreviewRoute from '../../app/(app)/import/preview.tsx';
import ImportResultRoute from '../../app/(app)/import/result.tsx';
import ExportRoute from '../../app/(app)/export.tsx';
import * as coaching from '../../src/features/coaching/index.ts';
import * as transfer from '../../src/features/transfer/index.ts';
import {
  CLIENTS_HREF,
  EXPORT_HREF,
  FEATURE_EXITS,
  IMPORT_HREF,
  IMPORT_STEPS,
  ROUTE_PATHS,
  SIGN_IN_ROUTE,
  clientFoodHref,
  clientHref,
  clientSessionHref,
  foodRoutes,
  journalLinks,
  strengthRoutes,
} from '../../src/features/routes.ts';

const mocked = router as unknown as Record<
  'push' | 'replace' | 'navigate' | 'back' | 'setParams' | 'canGoBack',
  jest.Mock
>;

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
  mockNow = '2026-12-17T10:00:00.000Z';
  mocked.canGoBack.mockReturnValue(true);
});

describe('strength route files', () => {
  it('open the calendar on the month in the route parameter', async () => {
    mockParams = { month: '2026-03' };
    await render(<CalendarRoute />);
    expect(screen.getByText('calendar:2026-03')).toBeTruthy();
  });
  it('open the calendar on the current device month when the parameter is missing', async () => {
    await render(<CalendarRoute />);
    expect(screen.getByText('calendar:2026-12')).toBeTruthy();
  });
  it('fall back to the current month when the parameter is not a month', async () => {
    mockNow = '2027-02-01T00:30:00.000Z';
    mockParams = { month: '2026-13' };
    await render(<CalendarRoute />);
    expect(screen.getByText('calendar:2027-02')).toBeTruthy();
  });
  it('render the activity and the active workout screens', async () => {
    const activity = await render(<ActivityRoute />);
    expect(screen.getByText('activity-screen')).toBeTruthy();
    await activity.unmount();
    await render(<ActiveRoute />);
    expect(screen.getByText('active-screen')).toBeTruthy();
  });
});

describe('clients, import and export route files', () => {
  it('default-export the screen of their feature', () => {
    expect(ClientsRoute).toBe(coaching.ClientsScreen);
    expect(ClientRoute).toBe(coaching.ClientScreen);
    expect(ClientFoodRoute).toBe(coaching.ClientFoodDayScreen);
    expect(ClientSessionRoute).toBe(coaching.ClientSessionScreen);
    expect(ImportFileRoute).toBe(transfer.FileScreen);
    expect(ImportColumnsRoute).toBe(transfer.ColumnsScreen);
    expect(ImportExercisesRoute).toBe(transfer.ExercisesScreen);
    expect(ImportPreviewRoute).toBe(transfer.PreviewScreen);
    expect(ImportResultRoute).toBe(transfer.ResultScreen);
    expect(ExportRoute).toBe(transfer.ExportScreen);
  });
});

describe('strengthRoutes', () => {
  const ID = '88888888-8888-4888-8888-888888888888';
  it('navigate to the Workouts tab and push the active workout', () => {
    strengthRoutes.workouts();
    expect(mocked.navigate).toHaveBeenCalledWith('/strength');
    strengthRoutes.active();
    expect(mocked.push).toHaveBeenCalledWith('/strength/active');
  });
  it('replace the screen with the Workouts tab after finishing', () => {
    strengthRoutes.afterFinish();
    expect(mocked.replace).toHaveBeenCalledWith('/strength');
  });
  it('push a session and an exercise history with their id', () => {
    strengthRoutes.session(ID);
    expect(mocked.push).toHaveBeenLastCalledWith({
      pathname: '/strength/session/[sessionId]',
      params: { sessionId: ID },
    });
    strengthRoutes.exerciseHistory(ID);
    expect(mocked.push).toHaveBeenLastCalledWith({
      pathname: '/strength/exercise/[exerciseId]',
      params: { exerciseId: ID },
    });
  });
  it('push the calendar with a month, or with empty params for the current month', () => {
    strengthRoutes.calendar('2026-03' as never);
    expect(mocked.push).toHaveBeenLastCalledWith({ pathname: '/strength/calendar', params: { month: '2026-03' } });
    strengthRoutes.calendar();
    expect(mocked.push).toHaveBeenLastCalledWith({ pathname: '/strength/calendar', params: {} });
  });
  it('set the month parameter and push the activity screen', () => {
    strengthRoutes.setMonth('2026-11' as never);
    expect(mocked.setParams).toHaveBeenCalledWith({ month: '2026-11' });
    strengthRoutes.activity();
    expect(mocked.push).toHaveBeenLastCalledWith('/strength/activity');
  });
  it('go back when it can, else replace with the Workouts tab', () => {
    strengthRoutes.back();
    expect(mocked.back).toHaveBeenCalledTimes(1);
    expect(mocked.replace).not.toHaveBeenCalled();
    mocked.canGoBack.mockReturnValue(false);
    strengthRoutes.back();
    expect(mocked.back).toHaveBeenCalledTimes(1);
    expect(mocked.replace).toHaveBeenCalledWith('/strength');
  });
  it('send a signed-out person to the sign-in route', () => {
    strengthRoutes.signIn();
    expect(SIGN_IN_ROUTE).toBe('/sign-in');
    expect(mocked.replace).toHaveBeenCalledWith('/sign-in');
  });
});

describe('foodRoutes', () => {
  const DAY = '2026-12-17' as never;
  it('navigate to a day with or without a date', () => {
    foodRoutes.day(DAY);
    expect(mocked.navigate).toHaveBeenLastCalledWith({ pathname: '/food', params: { date: DAY } });
    foodRoutes.day();
    expect(mocked.navigate).toHaveBeenLastCalledWith({ pathname: '/food', params: {} });
    foodRoutes.setDay(DAY);
    expect(mocked.setParams).toHaveBeenCalledWith({ date: DAY });
  });
  it('push the add, goals and entry screens with their params', () => {
    foodRoutes.addLabel(DAY);
    expect(mocked.push).toHaveBeenLastCalledWith({ pathname: '/food/label', params: { date: DAY } });
    foodRoutes.addEnergy(DAY);
    expect(mocked.push).toHaveBeenLastCalledWith({ pathname: '/food/energy', params: { date: DAY } });
    foodRoutes.goals();
    expect(mocked.push).toHaveBeenLastCalledWith('/food/goals');
    foodRoutes.entry('e1');
    expect(mocked.push).toHaveBeenLastCalledWith({ pathname: '/food/entry', params: { id: 'e1' } });
    foodRoutes.repeat('e1');
    expect(mocked.push).toHaveBeenLastCalledWith({ pathname: '/food/repeat', params: { id: 'e1' } });
  });
  it('open the label route in edit, copy and replace mode', () => {
    foodRoutes.edit('e1');
    expect(mocked.push).toHaveBeenLastCalledWith({ pathname: '/food/label', params: { edit: 'e1' } });
    foodRoutes.copy('e1');
    expect(mocked.push).toHaveBeenLastCalledWith({ pathname: '/food/label', params: { copy: 'e1' } });
    foodRoutes.replace('e1', DAY);
    expect(mocked.push).toHaveBeenLastCalledWith({ pathname: '/food/label', params: { replace: 'e1', date: DAY } });
  });
  it('go back when it can, else replace with the day', () => {
    foodRoutes.back();
    expect(mocked.back).toHaveBeenCalledTimes(1);
    mocked.canGoBack.mockReturnValue(false);
    foodRoutes.back();
    expect(mocked.replace).toHaveBeenCalledWith('/food');
  });
});

describe('route constants and hrefs', () => {
  it('name the shell links with the typed labels of the two tabs', () => {
    expect(journalLinks).toEqual([
      { id: 'food', href: '/food', labelKey: 'nav.food' },
      { id: 'workouts', href: '/strength', labelKey: 'nav.workouts' },
    ]);
  });
  it('keep the paths of the strength screens', () => {
    expect(ROUTE_PATHS.activeWorkout).toBe('/strength/active');
    expect(ROUTE_PATHS.calendar).toBe('/strength/calendar');
    expect(ROUTE_PATHS.activity).toBe('/strength/activity');
  });
  it('name the entry hrefs and the import wizard steps in order', () => {
    expect([CLIENTS_HREF, IMPORT_HREF, EXPORT_HREF]).toEqual(['/clients', '/import', '/export']);
    expect(Object.values(IMPORT_STEPS)).toEqual([
      '/import',
      '/import/columns',
      '/import/exercises',
      '/import/preview',
      '/import/result',
    ]);
    expect(FEATURE_EXITS).toEqual({ home: '/food', workouts: '/strength' });
  });
  it('build the client hrefs with their params', () => {
    expect(clientHref('r1')).toEqual({ pathname: '/clients/[relationshipId]', params: { relationshipId: 'r1' } });
    expect(clientFoodHref('r1')).toEqual({
      pathname: '/clients/[relationshipId]/food',
      params: { relationshipId: 'r1' },
    });
    expect(clientSessionHref('r1', 's1')).toEqual({
      pathname: '/clients/[relationshipId]/session/[sessionId]',
      params: { relationshipId: 'r1', sessionId: 's1' },
    });
  });
});
