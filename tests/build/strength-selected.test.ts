// Rows 98 and 123 (Tasks 247, 201; T-201): the owner selected F-057 (previous set reference) and F-059 (finish
// confirmation state) on 2027-01-01, so the shipped build carries their read and their text.
import { expect, test } from 'vitest';
import { ENABLED_FEATURES } from '../../apps/web/src/app/features.ts';
import { buildApp, scripts } from './build.ts';

test('T-201 a build carries the previous-set read and the text of F-057 and F-059', async () => {
  expect(ENABLED_FEATURES).toEqual(expect.arrayContaining(['F-057', 'F-059']));
  const js = scripts(await buildApp());
  for (const marker of ['strength_previous_set', 'strength.previousSet.', 'strength.finish.pending.'])
    expect(js, marker).toContain(marker);
});
