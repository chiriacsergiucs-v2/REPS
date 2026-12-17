// QG-01, D-608: the aggregate rejects failures, missing jobs and unauthorized impact-based skips.
import { describe, expect, test } from 'vitest';
import { evaluate } from '../../scripts/ci/verify-needs.mjs';

type Needs = Record<string, { result: string; outputs?: Record<string, string> }>;
const all = (result: string, docsOnly = 'false'): Needs => ({
  changes: { result: 'success', outputs: { impact: docsOnly === 'true' ? 'docs' : 'full' } },
  static: { result },
  unit: { result },
  ui: { result },
  sql: { result },
  build: { result },
  mobile: { result },
  dashboard_build: { result },
  e2e: { result },
  dashboard_e2e: { result },
});

describe('verify aggregate', () => {
  test('P: every stage green passes', () => {
    expect(evaluate(all('success')).failed).toEqual([]);
  });

  test.each(['static', 'unit', 'ui', 'sql', 'build', 'mobile', 'dashboard_build', 'e2e', 'dashboard_e2e'])(
    'N: a failure in %s fails verify',
    (job) => {
      const needs = all('success');
      needs[job] = { result: 'failure' };
      expect(evaluate(needs, 'pull_request').failed).toEqual([job]);
    },
  );

  test('N: a cancelled stage fails verify', () => {
    const needs = all('success');
    needs.unit = { result: 'cancelled' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['unit']);
  });

  test('P: docs-only change may skip runtime jobs', () => {
    const needs = all('success', 'true');
    for (const job of ['ui', 'sql', 'build', 'mobile', 'dashboard_build', 'e2e', 'dashboard_e2e']) {
      needs[job] = { result: 'skipped' };
    }
    expect(evaluate(needs, 'pull_request').failed).toEqual([]);
  });

  test('P: S3 may skip when the matcher found no SQL-reaching path (D-722)', () => {
    const needs = all('success');
    needs.changes = { result: 'success', outputs: { impact: 'full', sql: 'false' } };
    needs.sql = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual([]);
  });

  test('N: S3 skip fails without the sql verdict, on a release or on an unverified main push', () => {
    const needs = all('success');
    needs.sql = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['sql']);
    needs.changes = { result: 'success', outputs: { impact: 'full', sql: 'false' } };
    expect(evaluate(needs, 'pull_request', true).failed).toEqual(['sql']);
    expect(evaluate(needs, 'push').failed).toEqual(['sql']);
    expect(evaluate(needs, 'workflow_dispatch').failed).toEqual(['sql']);
  });

  test('P: S4 mobile may skip when the matcher found no path that reaches the app (Task 706)', () => {
    const needs = all('success');
    needs.changes = { result: 'success', outputs: { impact: 'full', mobile: 'false' } };
    needs.mobile = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual([]);
  });

  test('N: S4 mobile skip fails without the mobile verdict, on a release or on an unverified main push', () => {
    const needs = all('success');
    needs.mobile = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['mobile']);
    needs.changes = { result: 'success', outputs: { impact: 'full', mobile: 'false' } };
    expect(evaluate(needs, 'pull_request', true).failed).toEqual(['mobile']);
    expect(evaluate(needs, 'push').failed).toEqual(['mobile']);
    expect(evaluate(needs, 'workflow_dispatch').failed).toEqual(['mobile']);
  });

  test('N: a failed or missing S4 mobile fails verify, and its verdict never exempts another stage', () => {
    const needs = all('success');
    needs.changes = { result: 'success', outputs: { impact: 'full', mobile: 'false' } };
    needs.mobile = { result: 'failure' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['mobile']);
    delete needs.mobile;
    expect(evaluate(needs, 'pull_request').failed).toEqual(['mobile']);
    needs.mobile = { result: 'skipped' };
    needs.build = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['build']);
  });

  test('N: the sql verdict never exempts another stage', () => {
    const needs = all('success');
    needs.changes = { result: 'success', outputs: { impact: 'full', sql: 'false' } };
    needs.ui = { result: 'skipped' };
    needs.build = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['ui', 'build']);
  });

  test('N: a skip without the docs-only verdict fails', () => {
    const needs = all('success');
    needs.build = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['build']);
  });

  test('N: S0 and S1 never skip, even for docs-only changes', () => {
    const needs = all('success', 'true');
    needs.static = { result: 'skipped' };
    needs.unit = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['static', 'unit']);
  });

  test('N: a missing stage fails closed', () => {
    const needs = all('success');
    delete needs.e2e;
    expect(evaluate(needs, 'pull_request').failed).toEqual(['e2e']);
  });

  // G-124: the paused E2E stages are covered by their own tests below; build stands in for a runtime stage here.
  test('N: an unverified main, manual or release skip never passes', () => {
    const needs = all('success', 'true');
    needs.build = { result: 'skipped' };
    expect(evaluate(needs, 'push').failed).toEqual(['build']);
    needs.changes = { result: 'success', outputs: { impact: 'docs', main_safe: 'true' } };
    expect(evaluate(needs, 'push').failed).toEqual([]);
    expect(evaluate(needs, 'push', true).failed).toEqual(['build']);
    expect(evaluate(needs, 'workflow_dispatch').failed).toEqual(['build']);
    expect(evaluate(needs, 'pull_request', true).failed).toEqual(['build']);
  });

  test('P/N: dashboard-only changes skip product runtime, not dashboard runtime', () => {
    const needs = all('success');
    needs.changes = { result: 'success', outputs: { impact: 'dashboard' } };
    for (const job of ['sql', 'build', 'mobile', 'e2e']) needs[job] = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual([]);
    expect(evaluate(needs, 'push').failed).toEqual(['sql', 'build', 'mobile']);
    needs.changes = { result: 'success', outputs: { impact: 'dashboard', main_safe: 'true' } };
    expect(evaluate(needs, 'push').failed).toEqual([]);
    needs.dashboard_build = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['dashboard_build']);
  });

  test('P/N: isolated product domain changes may skip dashboard runtime only', () => {
    const needs = all('success');
    needs.changes = { result: 'success', outputs: { impact: 'product' } };
    needs.dashboard_build = { result: 'skipped' };
    needs.dashboard_e2e = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual([]);
    needs.sql = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['sql']);
  });

  test('N: unknown or forged legacy output cannot authorize a skip', () => {
    const needs = all('success');
    needs.changes = { result: 'success', outputs: { impact: 'unknown', docs_only: 'true' } };
    needs.build = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['build']);
  });

  test('N: failed prerequisites cannot authorize skips', () => {
    const needs = all('success', 'true');
    needs.static = { result: 'failure' };
    needs.e2e = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual(['static', 'e2e']);
  });

  test('P: G-124 a skipped E2E stage passes while E2E is paused, on a PR and on main', () => {
    const needs = all('success');
    needs.e2e = { result: 'skipped' };
    needs.dashboard_e2e = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request').failed).toEqual([]);
    expect(evaluate(needs, 'push').failed).toEqual([]);
  });

  test('N: G-124 a release run still requires both E2E stages', () => {
    const needs = all('success');
    needs.e2e = { result: 'skipped' };
    needs.dashboard_e2e = { result: 'skipped' };
    expect(evaluate(needs, 'pull_request', true).failed).toEqual(['e2e', 'dashboard_e2e']);
  });

  test('N: G-124 the pause does not excuse a failed or missing E2E stage, or a skipped prerequisite', () => {
    const failed = all('success');
    failed.e2e = { result: 'failure' };
    expect(evaluate(failed, 'pull_request').failed).toEqual(['e2e']);
    const missing = all('success');
    delete missing.dashboard_e2e;
    expect(evaluate(missing, 'pull_request').failed).toEqual(['dashboard_e2e']);
    const other = all('success');
    other.sql = { result: 'skipped' };
    expect(evaluate(other, 'pull_request').failed).toEqual(['sql']);
  });
});
