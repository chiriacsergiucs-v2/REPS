// T-201 for the screens of Tasks 135, 154, 218, 245, 761 and 197: with the feature that gates a route off, the route is not in the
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

const CASES: ReadonlyArray<{ screen: string; id: string; path: string; pattern?: string; gates: string[] }> = [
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
    screen: 'SCR-070 Reassign sets (Task 245)',
    id: 'RT-46',
    path: '/antrenamente/exercitiu/0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d/muta-seturi',
    pattern: '/antrenamente/exercitiu/:id/muta-seturi',
    gates: ['__FEATURE_F_018__', '__FEATURE_F_054__'],
  },
  {
    screen: 'SCR-069 Trainer home (Task 761)',
    id: 'RT-45',
    path: '/conexiuni/panou',
    gates: ['__FEATURE_F_020__', '__FEATURE_F_090__', '__FEATURE_F_098__'],
  },
];

describe.each(CASES)('T-201 $screen', ({ id, path, pattern = path, gates }) => {
  test('the route is in the table with its features on', async () => {
    const on = await patterns([]);
    expect(on.has(pattern)).toBe(true);
    expect(on.match(path)?.route.id).toBe(id);
  });

  test.each(gates)('the route is absent with %s off', async (gate) => {
    const off = await patterns([gate]);
    expect(off.has(pattern)).toBe(false);
    // The path may fall to the date route of the food day, which shows SCR-003 for a word that is not a date.
    expect(off.match(path)?.route.id).not.toBe(id);
  });
});

// SCR-068 (Task 197): F-031 Scheduled food suggestions is registered but not selected, so its constant is false in every
// build and the routine editor's route is never in the table; with the constant on (the day it moves to the eligible
// list) the route is there.
describe('T-201 SCR-068 Routines (Task 197)', () => {
  const path = '/mancare/rutine';

  test('the route is absent in this build, where F-031 is off', async () => {
    const built = await patterns([]);
    expect(built.has(path)).toBe(false);
    expect(built.match(path)?.route.id).not.toBe('RT-44');
  });

  test('the route is in the table once F-031 is on, and absent again with F-017 off', async () => {
    vi.resetModules();
    vi.stubGlobal('__FEATURE_F_031__', true);
    const on = await import('../../../apps/web/src/app/routes.ts');
    expect(on.matchRoute(path)?.route.id).toBe('RT-44');
    vi.resetModules();
    vi.stubGlobal('__FEATURE_F_017__', false);
    const off = await import('../../../apps/web/src/app/routes.ts');
    expect(off.ROUTES.some((r) => r.pattern === path)).toBe(false);
  });
});
