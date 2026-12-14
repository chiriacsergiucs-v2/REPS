import { describe, expect, test } from 'vitest';
import { classify, needsSql, sqlClosure } from '../../scripts/ci/impact-matcher.mjs';

describe('T-218 impact matcher', () => {
  test.each([
    ['M\tdocs/research/dashboard/workspace-specification.md', 'docs'],
    ['M\tscripts/check-workspace-traceability.mjs', 'docs-tooling'],
    ['M\ttests/ci/workspace-traceability.test.mjs', 'docs-tooling'],
    ['M\tdocs/research/dashboard/app/src/App.tsx', 'dashboard'],
    ['A\tdocs/research/dashboard/app/src/components/SourceAudit.tsx', 'dashboard'],
    ['M\tdocs/research/dashboard/workspace/model/normalize.mjs', 'dashboard'],
    ['M\ttests/ui/dashboard/workspace-source-audit.test.tsx', 'dashboard'],
    ['M\tdocs/research/dashboard/e2e/smoke.spec.ts', 'dashboard'],
    ['M\tdocs/research/dashboard/app/src/workspaceList.ts\nM\ttests/research/workspace-list.test.ts', 'dashboard'],
    ['M\tdocs/research/dashboard/app/src/workspaceCopy.ts\nM\ttests/research/workspace-shell.test.ts', 'dashboard'],
    ['M\tdocs/research/dashboard/app/src/views/DeliveryItem.tsx', 'dashboard'],
    // WS-19 progress view: build-time data only, no backend, network or planning imports.
    [
      'A\tdocs/research/dashboard/app/src/views/Progress.tsx\nA\tdocs/research/dashboard/app/src/progressCopy.ts',
      'dashboard',
    ],
    [
      'M\tdocs/research/dashboard/workspace/model/progress.mjs\nM\ttests/ui/dashboard/workspace-progress.test.tsx',
      'dashboard',
    ],
    // The mapping file and its validator feed the workspace check: full suite.
    ['M\tdocs/research/dashboard/workspace/pt-wp-mapping.json', 'full'],
    ['M\tdocs/research/dashboard/workspace/model/mapping.mjs', 'full'],
    // Modules that reach the private planning backend keep the full suite.
    ['M\tdocs/research/dashboard/app/src/views/Workspace.tsx', 'full'],
    ['M\tdocs/research/dashboard/app/src/planningGateway.ts', 'full'],
    ['M\tdocs/research/dashboard/app/src/network.ts', 'full'],
    ['M\tsrc/domains/food/model/food.ts', 'product'],
    ['M\tsrc/domains/food/model/food.ts\nM\tdocs/research/dashboard/app/src/App.tsx', 'full'],
    ['M\tdocs/research/dashboard/app/vite.config.ts', 'full'],
    ['M\tdocs/research/dashboard/app/src/components/Unclassified.tsx', 'full'],
    ['M\tdocs/research/competitor-research.md', 'dashboard'],
    ['M\tpackage.json', 'full'],
    ['M\t.github/workflows/ci.yml', 'full'],
    ['M\tscripts/ci/impact-matcher.mjs', 'full'],
    ['M\tsrc/app/App.tsx', 'full'],
    ['M\tsupabase/migrations/001.sql', 'full'],
    ['M\tdocs/flow-06/test-matrix.md', 'full'],
    ['M\tdocs/research/dashboard/app/src/App.tsx\nM\tscripts/check-workspace-traceability.mjs', 'full'],
    ['R100\tdocs/a.md\tdocs/b.md', 'full'],
    ['D\tREADME.md', 'full'],
    ['M\tREADME.md\tother', 'full'],
    ['M\t../README.md', 'full'],
    ['M\tREADME.md ', 'full'],
    ['M\tREADME.md\n\n', 'full'],
    ['M\tdocs/flow-13/release.md', 'full'],
    ['M\tdocs/research/dashboard/app/src/auth.ts', 'full'],
    ['', 'full'],
  ])('classifies %s as %s', (input, mode) => {
    expect(classify(input, 'pull_request')).toBe(mode);
  });

  test('main without verified predecessor, manual and releases never skip', () => {
    expect(classify('M\tREADME.md', 'push')).toBe('full');
    expect(classify('M\tREADME.md', 'pull_request', true)).toBe('full');
    expect(classify('M\tREADME.md', 'workflow_dispatch')).toBe('full');
    expect(classify('M\tREADME.md', 'workflow_dispatch', false, true)).toBe('full');
    expect(classify('M\tREADME.md', 'push', true, true)).toBe('full');
    expect(classify('M\tREADME.md', 'push', false, true)).toBe('docs');
    expect(classify('M\tdocs/research/dashboard/app/src/App.tsx', 'push', false, true)).toBe('dashboard');
    expect(classify('M\t.github/workflows/ci.yml', 'push', false, true)).toBe('full');
  });

  test('large diffs run everything', () => {
    expect(classify(Array(300).fill('M\tREADME.md').join('\n'), 'pull_request')).toBe('full');
  });
});

// D-722: S3 runs only when a changed path can reach the SQL tests or the local-stack integration tests.
describe('T-218 S3 matcher', () => {
  const closure = new Set(['vitest.config.ts', 'tests/integration/stack.ts', 'src/domains/identity/ui/SignInForm.tsx']);
  test.each([
    ['M\tdocs/flow-07/operating-model.md', false],
    ['M\tdocs/flow-07/work-packages.json\nM\tdocs/flow-08/dashboard.html', false],
    ['M\tgoals/reports/x.md\nA\t.claude/skills/build/SKILL.md', false],
    ['M\tsrc/domains/food/ui/FoodScreen.tsx\nM\ttests/ui/food.test.tsx', false],
    ['M\tsrc/domains/food/model/food.ts\nM\tsrc/ui-kit/Button.tsx\nM\tsrc/app/App.tsx', false],
    ['M\te2e/smoke.spec.ts\nM\tdocs/research/dashboard/app/src/App.tsx', false],
    ['M\tdocs/flow-04/sql-checks.sql', true],
    ['M\tsupabase/migrations/001.sql', true],
    ['M\tsupabase/README.md', true],
    ['M\tsupabase/config.toml', true],
    ['M\tsrc/domains/food/data/index.ts', true],
    ['M\tsrc/domains/food/index.ts', true],
    ['M\tsrc/platform/backend/index.ts', true],
    ['M\tsrc/shared/result.ts', true],
    ['M\ttests/integration/new.test.ts', true],
    ['M\ttests/integration/stack.ts', true],
    ['M\tsrc/domains/identity/ui/SignInForm.tsx', true],
    ['M\tvitest.config.ts', true],
    ['M\tpackage.json', true],
    ['M\tpnpm-lock.yaml', true],
    ['M\t.github/workflows/ci.yml', true],
    ['M\tscripts/with-local-stack.mjs', true],
    ['M\tREADME.md\nM\tsupabase/tests/x.sql', true],
    ['D\tREADME.md', true],
    ['R100\tdocs/a.md\tdocs/b.md', true],
    ['', true],
  ])('%s needs S3: %s', (input, expected) => {
    expect(needsSql(input, 'pull_request', false, false, closure)).toBe(expected);
  });

  test('manual, release and unverified main runs always run S3', () => {
    expect(needsSql('M\tREADME.md', 'workflow_dispatch', false, true, closure)).toBe(true);
    expect(needsSql('M\tREADME.md', 'pull_request', true, false, closure)).toBe(true);
    expect(needsSql('M\tREADME.md', 'push', false, false, closure)).toBe(true);
    expect(needsSql('M\tREADME.md', 'push', false, true, closure)).toBe(false);
  });

  test('large diffs run S3', () => {
    expect(needsSql(Array(300).fill('M\tREADME.md').join('\n'), 'pull_request', false, false, closure)).toBe(true);
  });

  test('the real closure holds the integration tests, the vitest config and what they import', () => {
    const real = sqlClosure();
    for (const file of [
      'vitest.config.ts',
      'tests/integration/stack.ts',
      'src/app/features.ts',
      'src/platform/backend/index.ts',
      'src/domains/identity/ui/SignInForm.tsx',
      'docs/research/dashboard/app/src/workspaceList.ts',
    ]) {
      expect(real.has(file)).toBe(true);
    }
    expect(needsSql('M\tsrc/app/features.ts', 'pull_request')).toBe(true);
  });
});
