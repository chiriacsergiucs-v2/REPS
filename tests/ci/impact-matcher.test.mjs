import { describe, expect, test } from 'vitest';
import { classify } from '../../scripts/ci/impact-matcher.mjs';

describe('T-218 impact matcher', () => {
  test.each([
    ['M\tdocs/research/dashboard/workspace-specification.md', 'docs'],
    ['M\tscripts/check-workspace-traceability.mjs', 'docs-tooling'],
    ['M\ttests/ci/workspace-traceability.test.mjs', 'docs-tooling'],
    ['M\tdocs/research/dashboard/app/src/App.tsx', 'full'],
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

  test('main and releases never skip', () => {
    expect(classify('M\tREADME.md', 'push')).toBe('full');
    expect(classify('M\tREADME.md', 'pull_request', true)).toBe('full');
    expect(classify('M\tREADME.md', 'workflow_dispatch')).toBe('full');
  });

  test('large diffs run everything', () => {
    expect(classify(Array(300).fill('M\tREADME.md').join('\n'), 'pull_request')).toBe('full');
  });
});
