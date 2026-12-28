// Task 931: the exercise import's mapping, on invented exercises. A changed export or a missing name fails, never
// guesses. No download and no database.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { run, toRows } from '../../scripts/ops/import-exercise-catalog.mjs';

const folder = mkdtempSync(join(tmpdir(), 'reps-exercise-test-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const exercise = {
  id: 'zz-squat',
  name: { en: 'Zz Squat', tr: 'Zz' },
  equipment: ['barbell'],
  primaryMuscles: ['abdominals'],
};

describe('Task 931 exercise mapping', () => {
  test('the Romanian name is shown; the English one and any alias are search words', () => {
    expect(toRows([exercise], { 'zz-squat': 'Zzgenuflexiune' }, new Map([['zz-squat', 'zzalias']]))).toEqual([
      {
        source: 'open_exercise_atlas',
        sourceCode: 'zz-squat',
        name: 'Zzgenuflexiune',
        nameSource: 'Zz Squat',
        equipment: ['barbell'],
        muscles: ['abs'],
        secondaryMuscles: [],
        category: null,
        difficulty: null,
        mechanic: null,
        force: null,
        aliases: 'Zz Squat zzalias',
      },
    ]);
  });

  test('an exercise without equipment or alias has an empty list and the English name only', () => {
    const [row] = toRows([{ id: 'zz', name: { en: 'Zz' } }], { zz: 'Zzro' });
    expect([row?.equipment, row?.aliases]).toEqual([[], 'Zz']);
  });

  test('an exercise without a Romanian name fails', () => {
    expect(() => toRows([exercise], {})).toThrow('no Romanian name');
  });

  test('an export that is not the pinned one fails before anything is read from it', async () => {
    const file = join(folder, 'exercises.json');
    writeFileSync(file, JSON.stringify([exercise]));
    await expect(run({ file, dryRun: true, databaseUrl: '' })).rejects.toThrow('the export changed');
  });
});
