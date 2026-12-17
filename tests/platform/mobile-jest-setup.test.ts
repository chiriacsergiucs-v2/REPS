// Task 715 (D-729 catch-up for Task 705): the apps/mobile jest setup. `pnpm --filter @ritm/mobile run test` must run the
// jest-expo tests and must fail when there are none (no --passWithNoTests); the jest dependencies are exact pins.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const pkg = JSON.parse(readFileSync('apps/mobile/package.json', 'utf8')) as {
  scripts: Record<string, string>;
  devDependencies: Record<string, string>;
  jest: { preset?: string };
};
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

describe('apps/mobile jest setup', () => {
  test('P: the test script runs jest with the jest-expo preset and does not pass with no tests', () => {
    expect(pkg.scripts.test).toMatch(/^jest\b/);
    expect(pkg.scripts.test).not.toContain('--passWithNoTests');
    expect(pkg.jest.preset).toBe('jest-expo');
  });

  test('P: jest, jest-expo, the jest types and the React Native preset are exact pins', () => {
    for (const name of ['jest', 'jest-expo', '@types/jest', '@react-native/jest-preset'])
      expect(pkg.devDependencies[name], name).toMatch(/^\d+\.\d+\.\d+$/);
  });

  test('P: there is at least one jest test under apps/mobile/tests', () => {
    const tests = walk('apps/mobile/tests').filter((file) => /\.test\.tsx?$/.test(file));
    expect(tests.length).toBeGreaterThan(0);
  });
});
