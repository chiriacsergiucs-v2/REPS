import { describe, expect, test } from 'vitest';
import { classify, needsMobile, needsSql, sqlClosure } from '../../scripts/ci/impact-matcher.mjs';

describe('T-218 impact matcher', () => {
  test.each([
    ['M\tdocs/research/dashboard/workspace-specification.md', 'docs'],
    // The run progress log and the goal files are prose only: no code reaches them.
    ['M\tdocs/goal-progress.md', 'docs'],
    ['A\tgoals/test-catchup-2026-12-20.md\nM\tgoals/README.md', 'docs'],
    ['M\tdocs/goal-progress.md\nM\tplanning/test-gaps.md', 'dashboard'],
    ['M\tdocs/goal-progress.md\nM\tscripts/ci/impact-matcher.mjs', 'full'],
    ['M\tgoals/sub/x.md', 'docs'],
    ['M\tdocs/adr/ADR-000-index.md\nM\tdocs/runbooks/mobile-build.md', 'docs'],
    ['M\t.claude/skills/build/SKILL.md\nM\tCLAUDE.md\nM\t.claude/vendored-skills.json', 'docs'],
    ['M\tdocs/ui-inventory/screens.html\nM\tdocs/flow-12/x.md', 'docs'],
    ['M\t.claude/settings.json', 'full'],
    ['M\t.claude/scripts/check-agent-files.mjs', 'full'],
    ['M\tdocs/flow-06/quality-gates.md', 'full'],
    ['M\t.github/workflows/ci.yml', 'full'],
    ['M\tscripts/check-workspace-traceability.mjs', 'docs-tooling'],
    ['M\ttests/ci/workspace-traceability.test.mjs', 'docs-tooling'],
    ['M\tdocs/research/dashboard/app/src/App.tsx', 'dashboard'],
    ['A\tdocs/research/dashboard/app/src/views/Milestones.tsx', 'dashboard'],
    [
      'M\tdocs/research/dashboard/app/src/planningExport.ts\nM\ttests/ui/dashboard/planning-views.test.tsx',
      'dashboard',
    ],
    ['M\tdocs/research/dashboard/e2e/smoke.spec.ts', 'dashboard'],
    ['M\tdocs/research/dashboard/build-data.mjs\nM\ttests/research/plan-dashboard-data.test.ts', 'dashboard'],
    // The network door reads same-origin datasets only; the dashboard has no backend.
    ['M\tdocs/research/dashboard/app/src/network.ts', 'dashboard'],
    // The planning store, its scripts and tests feed the dashboard data.
    ['M\tplanning/tasks.json\nM\tplanning/questions.json', 'dashboard'],
    ['A\tplanning/legal-findings.json', 'dashboard'],
    ['M\tscripts/planning/check-planning.mjs\nA\ttests/planning/check-planning.test.mjs', 'dashboard'],
    ['M\tplanning/tasks.json\nM\tscripts/check-workspace-traceability.mjs', 'full'],
    ['M\tplanning/sub/x.json', 'full'],
    // The mapping file and its validator feed the workspace check: full suite.
    ['M\tdocs/research/dashboard/workspace/pt-wp-mapping.json', 'full'],
    ['M\tdocs/research/dashboard/workspace/model/mapping.mjs', 'full'],
    ['M\tdocs/research/dashboard/workspace/model/progress.mjs', 'full'],
    ['M\tapps/web/src/domains/food/model/food.ts', 'product'],
    ['M\tapps/web/src/domains/food/model/food.ts\nM\tdocs/research/dashboard/app/src/App.tsx', 'full'],
    ['M\tdocs/research/dashboard/app/vite.config.ts', 'full'],
    ['M\tdocs/research/dashboard/app/src/components/Unclassified.tsx', 'full'],
    ['M\tdocs/research/competitor-research.md', 'dashboard'],
    ['M\tpackage.json', 'full'],
    ['M\tpnpm-workspace.yaml', 'full'],
    ['M\ttsconfig.base.json', 'full'],
    ['M\tapps/web/package.json', 'full'],
    ['M\tpackages/shared/src/result.ts', 'full'],
    ['M\tapps/web/src/domains/food/model/food.ts\nM\tapps/web/package.json', 'full'],
    ['M\t.github/workflows/ci.yml', 'full'],
    ['M\tscripts/ci/impact-matcher.mjs', 'full'],
    ['M\tapps/web/src/app/App.tsx', 'full'],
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
    // Cases kept from the retired docs-only-matcher.sh test (Task 813).
    ['M\tdocs/flow-08/dashboard.html', 'docs'],
    ['M\tdocs/research/dashboard/README.md', 'docs'],
    ['M\tdocs/flow-01/stage-report.md\nM\tpackage.json', 'full'],
    ['M\tpnpm-lock.yaml', 'full'],
    ['M\tscripts/check-docs.mjs', 'full'],
    ['M\tsrc/readme.mdx', 'full'],
    ['M\tdocs/notes with spaces.md', 'full'],
    ['C075\tdocs/a.md\tdocs/c.md', 'full'],
    ['T\tdocs/a.md', 'full'],
    ['docs/a.md', 'full'],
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
  const closure = new Set([
    'vitest.config.ts',
    'tests/integration/stack.ts',
    'apps/web/src/domains/identity/ui/SignInForm.tsx',
  ]);
  test.each([
    ['M\tdocs/flow-07/operating-model.md', false],
    ['M\tdocs/flow-07/work-packages.json\nM\tdocs/flow-08/dashboard.html', false],
    ['M\tgoals/reports/x.md\nA\t.claude/skills/build/SKILL.md', false],
    ['M\tapps/web/src/domains/food/ui/FoodScreen.tsx\nM\ttests/ui/food.test.tsx', false],
    [
      'M\tapps/web/src/domains/food/model/food.ts\nM\tapps/web/src/ui-kit/Button.tsx\nM\tapps/web/src/app/App.tsx',
      false,
    ],
    ['M\te2e/smoke.spec.ts\nM\tdocs/research/dashboard/app/src/App.tsx', false],
    ['M\tapps/mobile/app/index.tsx\nM\tplanning/tasks.json', false],
    ['M\tdocs/flow-04/sql-checks.sql', true],
    ['M\tsupabase/migrations/001.sql', true],
    ['M\tsupabase/README.md', true],
    ['M\tsupabase/config.toml', true],
    ['M\tapps/web/src/domains/food/data/index.ts', true],
    ['M\tapps/web/src/domains/food/index.ts', true],
    ['M\tpackages/backend/src/backend.ts', true],
    ['M\tpackages/shared/src/result.ts', true],
    ['M\ttests/integration/new.test.ts', true],
    ['M\ttests/integration/stack.ts', true],
    ['M\tapps/web/src/domains/identity/ui/SignInForm.tsx', true],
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
      'apps/web/src/app/features.ts',
      'apps/web/src/platform/setup.ts',
      'apps/web/src/domains/identity/ui/SignInForm.tsx',
    ]) {
      expect(real.has(file)).toBe(true);
    }
    expect(needsSql('M\tapps/web/src/app/features.ts', 'pull_request')).toBe(true);
  });
});

// Task 706: S4 mobile runs when a changed path can reach the Expo bundle, and for anything unknown.
describe('T-218 mobile matcher', () => {
  test.each([
    ['M\tdocs/flow-07/operating-model.md', false],
    ['M\tplanning/tasks.json\nM\tplanning/test-gaps.md', false],
    ['M\tapps/web/src/domains/food/ui/FoodScreen.tsx\nM\tapps/web/package.json', false],
    ['M\tsupabase/migrations/001.sql\nM\te2e/smoke.spec.ts\nM\ttests/ui/food.test.tsx', false],
    ['M\tscripts/ci/impact-matcher.mjs\nM\ttests/ci/impact-matcher.test.mjs', false],
    ['M\tapps/mobile/README.md', true],
    ['M\tapps/mobile/app/index.tsx', true],
    ['M\tapps/mobile/eas.json', true],
    ['M\tpackages/tokens/tokens.json', true],
    ['M\tpackages/ui-native/src/Button.tsx', true],
    ['M\tpackages/shared/src/result.ts', true],
    ['M\tpackages/i18n/src/index.ts', true],
    ['M\tpackages/device/src/index.ts', true],
    ['M\tpackages/backend/src/backend.ts', true],
    ['M\tpackages/domain-food/src/model/food.ts', true],
    ['M\tpackages/domain-food/package.json', true],
    ['M\tpnpm-lock.yaml', true],
    ['M\tpackage.json', true],
    ['M\ttsconfig.base.json', true],
    ['M\t.github/workflows/ci.yml', true],
    ['M\t.github/actions/setup/action.yml', true],
    ['M\tscripts/check-mobile.mjs', true],
    ['M\tscripts/check-licences.mjs', true],
    ['M\tscripts/scan-secrets.mjs', true],
    ['M\tdocs/runbooks/mobile-build.md', true],
    ['M\tdocs/runbooks/other.md\nM\tscripts/other.mjs', false],
    ['M\tsomething-unknown.txt', true],
    ['M\tapps/web/src/app/features.ts', true],
    ['M\tdocs/flow-07/operating-model.md\nM\tpackages/shared/src/result.ts', true],
    ['D\tREADME.md', true],
    ['R100\tdocs/a.md\tdocs/b.md', true],
    ['', true],
  ])('%s needs S4 mobile: %s', (input, expected) => {
    expect(needsMobile(input, 'pull_request')).toBe(expected);
  });

  test('manual, release and unverified main runs always run S4 mobile', () => {
    expect(needsMobile('M\tREADME.md', 'workflow_dispatch', false, true)).toBe(true);
    expect(needsMobile('M\tREADME.md', 'pull_request', true, false)).toBe(true);
    expect(needsMobile('M\tREADME.md', 'push', false, false)).toBe(true);
    expect(needsMobile('M\tREADME.md', 'push', false, true)).toBe(false);
  });

  test('large diffs run S4 mobile', () => {
    expect(needsMobile(Array(300).fill('M\tREADME.md').join('\n'), 'pull_request')).toBe(true);
  });
});

// Task 704: domain packages (packages/domain-<d>/src/{model,data}) are product source; src/model is S3-free.
describe('T-218 domain package paths', () => {
  test('classify answers product for a domain model file and full with a package.json beside it', () => {
    expect(classify('M\tpackages/domain-food/src/model/totals.ts', 'pull_request')).toBe('product');
    expect(
      classify('M\tpackages/domain-food/src/model/totals.ts\nM\tpackages/domain-food/package.json', 'pull_request'),
    ).toBe('full');
  });

  test('needs S3 is false for a domain model file and true for data and for the integration closure', () => {
    // The real closure: it holds the identity consent model, which the integration tests import.
    const closure = sqlClosure();
    expect(closure.has('packages/domain-identity/src/model/consent.ts')).toBe(true);
    expect(needsSql('M\tpackages/domain-food/src/model/totals.ts', 'pull_request', false, false, closure)).toBe(false);
    expect(needsSql('M\tpackages/domain-food/src/data/index.ts', 'pull_request', false, false, closure)).toBe(true);
    expect(needsSql('M\tpackages/domain-identity/src/model/consent.ts', 'pull_request', false, false, closure)).toBe(
      true,
    );
  });
});
