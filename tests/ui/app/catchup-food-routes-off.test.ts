// T-201 for SCR-072 (Task 141, F-099) and SCR-090 (Task 315, F-117), the rows of planning/test-gaps.md: with a gating
// feature off the route is not in the route table. The constants are plain globals in the test run, so each case stubs
// them and loads the table afresh.
import { afterEach, describe, expect, test, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function routeIds(off: string[]): Promise<string[]> {
  vi.resetModules();
  for (const feature of off) vi.stubGlobal(feature, false);
  const routes = await import('../../../apps/web/src/app/routes.ts');
  return routes.ROUTES.map((route) => route.id);
}

describe.each([
  { id: 'RT-78', screen: 'SCR-110 training places', gates: [['__FEATURE_F_052__'], ['__FEATURE_F_018__']] },
  { id: 'RT-77', screen: 'SCR-098 trends', gates: [['__FEATURE_F_125__'], ['__FEATURE_F_017__']] },
  { id: 'RT-49', screen: 'SCR-072 personal foods', gates: [['__FEATURE_F_099__']] },
  { id: 'RT-76', screen: 'SCR-074 compare', gates: [['__FEATURE_F_101__'], ['__FEATURE_F_017__']] },
  {
    id: 'RT-50',
    screen: 'SCR-090 meal ideas',
    gates: [['__FEATURE_F_117__'], ['__FEATURE_F_017__'], ['__FEATURE_F_093__', '__FEATURE_F_095__']],
  },
])('T-201 $screen', ({ id, gates }) => {
  test('the route is in the table with its features on', async () => {
    expect(await routeIds([])).toContain(id);
  });

  test.each(gates.map((off) => ({ off, name: off.join(' and ') })))('it is absent with $name off', async ({ off }) => {
    expect(await routeIds(off)).not.toContain(id);
  });
});
