// Fakes shared by the catchup-food-* suites (D-729 catch-up, food rows of planning/test-gaps.md). Every data port method
// answers "offline" until a test supplies it. Not a test file.
import { act } from '@testing-library/react-native';

type Port = Record<string, jest.Mock>;
export const ports = {
  foodData: {} as Port,
  foodMealSlots: {} as Port,
  foodSavedMeals: {} as Port,
  foodPersonalFoods: {} as Port,
  foodServings: {} as Port,
  foodSeriesReads: {} as Port,
  foodWeekReads: {} as Port,
  mealIdeasReads: {} as Port,
  foodRoutineItems: {} as Port,
  foodSuggestions: {} as Port,
  foodTrainerReads: {} as Port,
  foodTrainerDayReviews: {} as Port,
};

const focusEffects = new Set<() => unknown>();
export const state: {
  online: boolean;
  zone: string | null;
  params: Record<string, string | undefined>;
  /** The last `usePreventRemove` call of the screen under test. */
  guard: { active: boolean; callback: (event: { data: { action: unknown } }) => void } | null;
} = { online: true, zone: null, params: {}, guard: null };

export const navigation = { dispatch: jest.fn() };

const offline = async () => ({ ok: false, error: { kind: 'offline' } });
const port = (store: Port) =>
  new Proxy({}, { get: (_target, name: string) => (store[name] ??= jest.fn(offline)) }) as never;

/** The domain package with every data port replaced by its fake. */
export function domainFood(actual: Record<string, unknown>) {
  const fakes = Object.fromEntries(Object.entries(ports).map(([name, store]) => [name, port(store)]));
  return { ...actual, ...fakes };
}

export function expoRouter() {
  const React = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');
  const router = {
    push: jest.fn(),
    navigate: jest.fn(),
    setParams: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: jest.fn(() => true),
  };
  return {
    router,
    useRouter: () => router,
    useNavigation: () => navigation,
    useLocalSearchParams: () => state.params,
    usePreventRemove: (active: boolean, callback: (event: { data: { action: unknown } }) => void) => {
      state.guard = { active, callback };
    },
    Redirect: ({ href }: { href: string }) => React.createElement(Text, null, `redirect:${href}`),
    useFocusEffect: (effect: () => (() => void) | undefined) =>
      React.useEffect(() => {
        focusEffects.add(effect);
        const cleanup = effect();
        return () => {
          focusEffects.delete(effect);
          cleanup?.();
        };
      }, [effect]),
  };
}

/** Stands in for a screen where a test reads only which screen a route opens. */
export function stubScreen() {
  const React = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');
  return React.createElement(Text, null, 'screen');
}

/** The screen comes back into focus. */
export async function focusAgain(): Promise<void> {
  await act(async () => {
    for (const effect of [...focusEffects]) effect();
  });
}

export function resetFakes(): void {
  jest.clearAllMocks();
  for (const store of Object.values(ports)) for (const key of Object.keys(store)) Reflect.deleteProperty(store, key);
  state.online = true;
  state.zone = null;
  state.params = {};
  state.guard = null;
}

/** A promise a test settles when it wants the answer to arrive. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

export const ENTRY_ID = '77777777-7777-4777-8777-777777777777';
export const DAY = '2026-12-10';
export const foodEntry = (over: Record<string, unknown> = {}) =>
  ({
    id: ENTRY_ID,
    revision: 2,
    route: 'manual',
    foodName: 'Iaurt',
    journalDate: DAY,
    recordedAt: '2026-12-10T08:00:00.000Z',
    entryZone: 'Europe/Bucharest',
    eatenAt: null,
    mealSlotId: null,
    deletedAt: null,
    copiedFrom: null,
    basis: 'per_100_g',
    labelEnergyValue: '80',
    energyUnit: 'kcal',
    energyValue: '120',
    preparationState: 'as_sold',
    portionQuantity: '150',
    portionMeasure: 'g',
    proteinPerBasis: '4',
    fatPerBasis: null,
    carbohydratePerBasis: '6',
    fibrePerBasis: null,
    sugarsPerBasis: null,
    saltPerBasis: null,
    saturatedFatPerBasis: null,
    cholesterolPerBasis: null,
    sodiumPerBasis: null,
    replacedBy: null,
    updatedAt: null,
    ...over,
  }) as never;

export const foodDay = (entries: unknown[] = [foodEntry()], total = '120') =>
  ({
    date: DAY,
    entries,
    totals: {
      journalDate: DAY,
      lines: entries.length ? [{ unit: 'kcal', totalUnrounded: total, entryCount: entries.length }] : [],
    },
  }) as never;

export const SLOTS = [
  { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', label: 'Mic dejun', position: 1, revision: 4 },
  { id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', label: 'Cină', position: 2, revision: 4 },
] as never as Array<{ id: string; label: string; position: number; revision: number }>;
