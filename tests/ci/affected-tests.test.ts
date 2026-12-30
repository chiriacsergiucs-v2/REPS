// Owner request 2026-12-28: S1 and S2 run only the affected tests plus the tests that read files, and fail closed.
import { describe, expect, test } from 'vitest';
import { alwaysRunTests, needsAllTests, setupClosure } from '../../scripts/ci/impact-matcher.mjs';
import { vitestArgs } from '../../scripts/ci/run-tests.mjs';

const closure = setupClosure();

describe('--tests verdict', () => {
  test.each([
    ['M\tapps/web/src/domains/food/ui/FoodScreen.tsx', false],
    ['M\tapps/web/src/ui-kit/kit.css', false],
    ['M\tapps/mobile/app/index.tsx\nM\tplanning/tasks.json', false],
    ['M\tpackages/domain-food/src/model/gtin.ts\nA\ttests/domains/food/new.test.ts', false],
    ['M\tCLAUDE.md\nM\tdocs/flow-02/features.json', false],
    ['M\tpnpm-lock.yaml', true],
    ['M\tpackage.json', true],
    ['M\tapps/web/package.json', true],
    ['M\tdocs/research/dashboard/app/package.json', true],
    ['M\ttsconfig.base.json', true],
    ['M\tvitest.config.ts', true],
    ['M\tapps/web/vite.config.ts', true],
    ['M\tapps/web/src/app/features.ts', true],
    ['M\tapps/web/src/platform/setup.ts', true],
    ['M\ttests/ui/setup.ts', true],
    ['M\ttests/architecture/source.ts', true],
    ['M\t.github/workflows/ci.yml', true],
    ['M\tscripts/ci/run-tests.mjs', true],
    ['A\tsupabase/migrations/001.sql\nM\tsupabase/tests/data_paths.json\nM\tsupabase/tests/_x.psql', false],
    ['M\tscripts/check-docs.mjs\nM\tscripts/planning/apply.mjs', false],
    ['A\tapps/mobile/tests/ui/food.test.tsx\nM\te2e/smoke.spec.ts\nM\tscripts/ops/data/exercises-extra.json', false],
    ['M\t.claude/settings.json\nA\t.claude/hooks/guard.mjs\nM\t.github/workflows/deploy.yml', false],
    ['M\t.github/actions/setup/action.yml', true],
    ['M\tapps/mobile/package.json', true],
    ['M\tsupabase/config.toml', true],
    ['M\tsupabase/scripts/check-migrations.sh', true],
    ['M\tscripts/ci/impact-matcher.mjs', true],
    ['M\tsupabase/README.md', true],
    ['M\tpackages/tokens/tokens.json', true],
    ['M\tsomething/new.ts', true],
    ['D\tapps/web/src/domains/food/ui/FoodScreen.tsx', true],
    ['', true],
  ])('%s runs everything: %s', (input, everything) => {
    expect(needsAllTests(input, 'pull_request', false, false, closure)).toBe(everything);
  });

  test('untrusted events run everything', () => {
    const input = 'M\tREADME.md';
    expect(needsAllTests(input, 'push', false, false, closure)).toBe(true);
    expect(needsAllTests(input, 'push', false, true, closure)).toBe(false);
    expect(needsAllTests(input, 'pull_request', true, false, closure)).toBe(true);
    expect(needsAllTests(input, 'workflow_dispatch', false, true, closure)).toBe(true);
    expect(needsAllTests(input, 'schedule', false, true, closure)).toBe(true);
  });
});

describe('tests that always run', () => {
  const always = alwaysRunTests();

  test('include the boundary and workflow guards and the tests that read sources, also through a helper', () => {
    expect(always).toEqual(
      expect.arrayContaining([
        'tests/architecture/network.test.ts',
        'tests/ci/verify-job.test.ts',
        'tests/security/raw-html-lint.test.ts',
        'tests/platform/service-worker.test.ts',
        'tests/ui/ui-kit/accent-contrast.test.ts',
        'tests/find-it/food/scr-064-report.test.tsx',
        'tests/ui/dashboard/accesslint-all-views.test.tsx',
      ]),
    );
  });
});

describe('vitest arguments', () => {
  const none = { allTests: undefined, base: undefined, impact: undefined };
  const base = 'a'.repeat(40);
  const diff = () => ['apps/web/src/x.ts'];
  const always = () => ['tests/ci/a.test.ts'];

  test('a narrowed run relates the changed files and the reading tests', () => {
    expect(vitestArgs('unit', { allTests: 'false', base, impact: 'full' }, diff, always)).toEqual([
      'related',
      'apps/web/src/x.ts',
      'tests/ci/a.test.ts',
      '--run',
      '--project',
      'unit',
      '--passWithNoTests',
    ]);
  });

  test('a missing verdict, base or diff runs the whole project', () => {
    const fail = () => {
      throw new Error('bad revision');
    };
    for (const set of [{ base }, { allTests: 'true', base }, { allTests: 'false', base: '' }]) {
      const env = { ...none, ...set };
      expect(vitestArgs('unit', env, diff, always)).toEqual(['run', '--project', 'unit']);
    }
    expect(vitestArgs('unit', { ...none, allTests: 'false', base }, fail, always)).toEqual([
      'run',
      '--project',
      'unit',
    ]);
  });

  test('a whole UI run keeps the dashboard split of the impact', () => {
    expect(vitestArgs('ui', { ...none, impact: 'dashboard' }, diff, always)).toEqual([
      'run',
      '--project',
      'ui',
      'tests/ui/dashboard',
    ]);
    expect(vitestArgs('ui', { ...none, impact: 'product' }, diff, always)).toEqual([
      'run',
      '--project',
      'ui',
      '--exclude',
      'tests/ui/dashboard/**',
    ]);
  });
});
