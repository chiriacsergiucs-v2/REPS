// Task 854 (D-729 catch-up): a feature listed in NOT_BUILT_FEATURES has no code behind it. No source file of an app or a
// package names its id or its compile-time constant (@reps/shared/features lists them, feature-constants.d.ts declares them). When
// a feature gets code, it leaves the list in the same pull request.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import {
  ELIGIBLE_FEATURES,
  ENABLED_FEATURES,
  featureConstant,
  featureDefines,
  NOT_BUILT_FEATURES,
} from '../../apps/web/src/app/features.ts';

const listings = ['packages/shared/src/features.ts', 'apps/web/src/app/feature-constants.d.ts'];
const walk = (dir: string): string[] =>
  readdirSync(dir)
    .filter((name) => name !== 'node_modules')
    .flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : /\.(?:ts|tsx)$/.test(path) ? [path] : [];
    });
const roots = [
  'apps/web/src',
  'apps/mobile/app',
  'apps/mobile/src',
  ...readdirSync('packages').map((p) => `packages/${p}/src`),
];
const sources = roots
  .flatMap(walk)
  .filter((f) => !listings.includes(f))
  .map((f) => ({ file: f, text: readFileSync(f, 'utf8') }));

describe('Task 854 not-built features', () => {
  test('every listed feature is selected, disabled and defined false', () => {
    const defines = featureDefines();
    for (const id of NOT_BUILT_FEATURES) {
      expect(ELIGIBLE_FEATURES).toContain(id);
      expect(ENABLED_FEATURES).not.toContain(id);
      expect(defines[featureConstant(id)]).toBe('false');
    }
  });

  test('no source file names a listed feature', () => {
    expect(sources.length).toBeGreaterThan(100);
    const hits = NOT_BUILT_FEATURES.flatMap((id) => {
      const named = new RegExp(`${featureConstant(id)}|['"\`]${id}['"\`]`);
      return sources.filter((s) => named.test(s.text)).map((s) => `${id} in ${s.file}`);
    });
    expect(hits).toEqual([]);
  });
});
