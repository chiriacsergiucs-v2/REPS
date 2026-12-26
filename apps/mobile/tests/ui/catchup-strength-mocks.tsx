// Mocks and fixtures shared by the catchup-strength-* suites (D-729 catch-up, strength rows of planning/test-gaps.md).
// Used from `jest.mock` factories through `require`, so it imports no product code.
import { useEffect } from 'react';

export const state = { online: true, params: {} as Record<string, string> };
export const strength: Record<string, jest.Mock> = {};
export const offline = async () => ({ ok: false, error: { kind: 'offline' } });
export const strengthData = new Proxy({} as Record<string, jest.Mock>, {
  get: (_target, name: string) => (strength[name] ??= jest.fn(offline)),
});

export const router = {
  push: jest.fn(),
  navigate: jest.fn(),
  setParams: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
  canGoBack: jest.fn(() => true),
};
const focused = new Set<() => unknown>();
/** The screens' focus effects run again, as when the person comes back to a mounted screen. */
export const refocus = () => focused.forEach((effect) => effect());
export const expoRouter = () => ({
  router,
  useRouter: () => router,
  useLocalSearchParams: () => state.params,
  usePreventRemove: jest.fn(),
  useNavigation: () => ({ dispatch: jest.fn() }),
  useFocusEffect: (effect: () => (() => void) | undefined) => {
    useEffect(() => {
      focused.add(effect);
      const cleanup = effect();
      return () => {
        focused.delete(effect);
        cleanup?.();
      };
    }, [effect]);
  },
});

export const transfer = () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
    discardImportDraft: jest.fn(async () => undefined),
    discardSentImport: jest.fn(async () => undefined),
  },
  clearImportSession: jest.fn(),
});

export const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};

export const EX = '88888888-8888-4888-8888-888888888888';
export const EX2 = '77777777-7777-4777-8777-777777777777';

export const draftSet = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  exerciseId: EX,
  position: 1,
  loadValue: '100',
  loadUnit: 'kg',
  reps: 5,
  exerciseName: 'Genuflexiuni',
  savedAt: '2026-12-17T08:05:00.000Z',
  ...over,
});
export const draft = (over: Record<string, unknown> = {}) => ({
  accountId: 'c1',
  schemaVersion: 1,
  sessionId: 'w9',
  sessionDate: '2026-12-17',
  entryZone: 'Europe/Bucharest',
  startedAt: '2026-12-17T08:00:00.000Z',
  status: 'in_progress',
  finishOperationId: null as string | null,
  sets: [draftSet()],
  restTimerRun: null,
  ...over,
});
export const set = (over: Record<string, unknown> = {}) => ({ ...draftSet(), excludedFromComparison: false, ...over });
export const workout = (over: Record<string, unknown> = {}) => ({
  id: 'w1',
  clientId: 'c1',
  sessionDate: '2026-12-10',
  source: 'logged',
  confirmedAt: '2026-12-10T10:00:00.000Z',
  revision: 1,
  deletedAt: null,
  sets: [set()],
  ...over,
});
