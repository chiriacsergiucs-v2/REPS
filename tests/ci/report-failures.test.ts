// QG-27: the failure reporter names failed T-### ids and links them to the test matrix.
import { describe, expect, test } from 'vitest';
import { failedTests, render } from '../../scripts/ci/report-failures.mjs';

const report = {
  testResults: [
    {
      name: '/repo/tests/ci/docs-only-matcher.test.ts',
      status: 'failed',
      assertionResults: [
        { fullName: 'T-218 docs-only matcher N: source code forces the full run', status: 'failed' },
        { fullName: 'T-218 docs-only matcher P: a stage artifact is docs-only', status: 'passed' },
        { ancestorTitles: ['no id'], title: 'plain test', status: 'failed' },
      ],
    },
    {
      name: '/repo/tests/T-179-broken.test.ts',
      status: 'failed',
      message: 'SyntaxError: x\nstack',
      assertionResults: [],
    },
    {
      name: '/repo/tests/ok.test.ts',
      status: 'passed',
      assertionResults: [{ fullName: 'T-001 ok', status: 'passed' }],
    },
  ],
};

describe('failure reporter', () => {
  test('lists every failed test with its T-### ids, including files that failed to run', () => {
    const failures = failedTests(report);
    expect(failures.map((f) => f.ids)).toEqual([['T-218'], [], ['T-179']]);
    expect(failures[1]?.name).toBe('no id plain test');
    expect(failures[2]?.name).toBe('file failed to run: SyntaxError: x');
  });

  test('renders step outcomes and links ids to the matrix', () => {
    const md = render({ unit: { outcome: 'failure' } }, failedTests(report), 'MATRIX');
    expect(md).toContain('| unit | failure |');
    expect(md).toContain('[T-218](MATRIX)');
    expect(md).toContain('| no T-id | no id plain test |');
  });

  test('says so when nothing failed', () => {
    expect(render({ unit: { outcome: 'success' } }, [], 'MATRIX')).toContain('No failed tests');
  });
});
