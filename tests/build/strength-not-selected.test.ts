// Rows 98 and 123 (Tasks 247, 201; T-201): F-059 (finish confirmation state) and F-057 (previous set reference) are not
// selected, so the shipped build carries neither their read nor their text.
import { expect, test } from 'vitest';
import { NOT_SELECTED_FEATURES } from '../../apps/web/src/app/features.ts';
import { buildApp, scripts } from './build.ts';

test('T-201 a build without F-057 and F-059 carries no previous-set read and none of their text', async () => {
  expect(NOT_SELECTED_FEATURES).toEqual(expect.arrayContaining(['F-057', 'F-059']));
  const js = scripts(await buildApp());
  expect(js).toContain('/antrenamente');
  for (const marker of ['strength_previous_set', 'strength.previousSet.', 'strength.finish.pending.'])
    expect(js, marker).not.toContain(marker);
});
