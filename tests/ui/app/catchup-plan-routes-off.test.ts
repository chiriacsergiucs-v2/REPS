// T-201 rows of planning/test-gaps.md for the plan, recipe and prep routes (Tasks 179, 183, 318 to 323, and the plan
// screens of goal all-fix batch 6): with a gating feature off the route is not in the route table. The feature constants
// are plain globals in the test run, so each case stubs them and loads the table afresh.
import { afterEach, describe, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function routeIds(off?: string): Promise<string[]> {
  vi.resetModules();
  if (off) vi.stubGlobal(off, false);
  const routes = await import('../../../apps/web/src/app/routes.ts');
  return routes.ROUTES.map((route) => route.id);
}

describe.each([
  { id: 'RT-79', screen: 'SCR-082 weekly plan', gates: ['__FEATURE_F_109__'] },
  { id: 'RT-80', screen: 'SCR-086 plan review', gates: ['__FEATURE_F_109__', '__FEATURE_F_113__'] },
  { id: 'RT-81', screen: 'SCR-088 recipe', gates: ['__FEATURE_F_115__', '__FEATURE_F_017__'] },
  {
    id: 'RT-85',
    screen: 'SCR-087 prep session',
    gates: ['__FEATURE_F_114__', '__FEATURE_F_109__', '__FEATURE_F_115__', '__FEATURE_F_017__'],
  },
  { id: 'RT-87', screen: 'SCR-102 plan wizard', gates: ['__FEATURE_F_109__', '__FEATURE_F_129__'] },
  { id: 'RT-88', screen: 'SCR-085 meal slots', gates: ['__FEATURE_F_109__', '__FEATURE_F_112__'] },
  { id: 'RT-89', screen: 'SCR-083 training-aware plan', gates: ['__FEATURE_F_109__', '__FEATURE_F_110__'] },
])('T-201 $screen', ({ id, gates }) => {
  test('the route is in the table with its features on', async () => {
    expect(await routeIds()).toContain(id);
  });

  test.each(gates)('it is absent with %s off', async (gate) => {
    expect(await routeIds(gate)).not.toContain(id);
  });
});
