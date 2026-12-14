import { describe, expect, test } from 'vitest';
import { classify } from '../../scripts/ci/impact-matcher.mjs';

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
