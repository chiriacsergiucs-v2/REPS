// T-201 for the screens of Tasks 135, 154, 218, 761 and 197: with the feature that gates a route off, the route is not in the
// route table (the path no longer reaches the screen), and with it on the route is there. The feature
// constants are plain globals in the test run, so each case stubs them and loads the route table afresh.
import { afterEach, describe, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function patterns(
  off: string[],
): Promise<{ has: (pattern: string) => boolean; match: (path: string) => { route: { id: string } } | null }> {
  vi.resetModules();
  for (const feature of off) vi.stubGlobal(feature, false);
  const routes = await import('../../../apps/web/src/app/routes.ts');
  return {
    has: (pattern) => routes.ROUTES.some((r) => r.pattern === pattern),
    match: (path) => routes.matchRoute(path),
  };
}

const CASES: ReadonlyArray<{ screen: string; id: string; path: string; gates: string[] }> = [
  {
    screen: 'SCR-065 History (Task 218)',
    id: 'RT-41',
    path: '/istoric',
    gates: ['__FEATURE_F_017__', '__FEATURE_F_018__'],
  },
  { screen: 'SCR-064 Nutrition report (Task 135)', id: 'RT-40', path: '/mancare/raport', gates: ['__FEATURE_F_017__'] },
  {
    screen: 'SCR-067 Nutrient analysis (Task 154)',
    id: 'RT-43',
    path: '/mancare/analiza',
    gates: ['__FEATURE_F_017__', '__FEATURE_F_094__'],
  },
  {
    screen: 'SCR-069 Trainer home (Task 761)',
    id: 'RT-45',
    path: '/conexiuni/panou',
    gates: ['__FEATURE_F_020__', '__FEATURE_F_090__', '__FEATURE_F_098__'],
  },
];

describe.each(CASES)('T-201 $screen', ({ id, path, gates }) => {
  test('the route is in the table with its features on', async () => {
    const on = await patterns([]);
    expect(on.has(path)).toBe(true);
    expect(on.match(path)?.route.id).toBe(id);
  });

  test.each(gates)('the route is absent with %s off', async (gate) => {
    const off = await patterns([gate]);
    expect(off.has(path)).toBe(false);
    // The path may fall to the date route of the food day, which shows SCR-003 for a word that is not a date.
    expect(off.match(path)?.route.id).not.toBe(id);
  });
});

// SCR-068 (Task 197): F-031 Scheduled food suggestions is selected (owner, 2027-01-01), so the routine editor's route
// is in the table; with its constant off it is not.
describe('T-201 SCR-068 Routines (Task 197)', () => {
  const path = '/mancare/rutine';

  test('the route is absent with F-031 off', async () => {
    const off = await patterns(['__FEATURE_F_031__']);
    expect(off.has(path)).toBe(false);
    expect(off.match(path)?.route.id).not.toBe('RT-44');
  });

  test('the route is in the table in this build, and absent again with F-017 off', async () => {
    vi.resetModules();
    const on = await import('../../../apps/web/src/app/routes.ts');
    expect(on.matchRoute(path)?.route.id).toBe('RT-44');
    vi.resetModules();
    vi.stubGlobal('__FEATURE_F_017__', false);
    const off = await import('../../../apps/web/src/app/routes.ts');
    expect(off.ROUTES.some((r) => r.pattern === path)).toBe(false);
  });
});
