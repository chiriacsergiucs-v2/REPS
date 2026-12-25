// WP-080 deploy guard (ADR-019, RV4-008): deploy only the `main` tip after a green CI; a rollback sha must be on `main`
// with a green `verify`. Pure decisions; the GitHub API calls are not exercised here.
import { describe, expect, test } from 'vitest';
import { checkRollback, decideMain, decideTip } from '../../scripts/ci/deploy-guard.mjs';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const run = { conclusion: 'success', event: 'push', headBranch: 'main', headSha: A, mainTip: A };

describe('WP-080 deploy guard: CI on main', () => {
  test('P: CI succeeded on the main tip deploys that sha', () => {
    expect(decideMain(run)).toMatchObject({ deploy: true, sha: A });
  });
  test('N: a sha that is no longer the main tip is not deployed', () => {
    expect(decideMain({ ...run, mainTip: B })).toMatchObject({ deploy: false });
  });
  test('N: a failed CI run is not deployed', () => {
    expect(decideMain({ ...run, conclusion: 'failure' })).toMatchObject({ deploy: false });
  });
  test('N: a pull_request CI run is not deployed', () => {
    expect(decideMain({ ...run, event: 'pull_request' })).toMatchObject({ deploy: false });
  });
  test('N: a push to another branch is not deployed', () => {
    expect(decideMain({ ...run, headBranch: 'feature' })).toMatchObject({ deploy: false });
  });
  test('N: an unknown main tip is not deployed', () => {
    expect(decideMain({ ...run, mainTip: undefined })).toMatchObject({ deploy: false });
  });
});

describe('WP-080 deploy guard: rollback input (RV4-008, T-207 path)', () => {
  const ok = { sha: A, compareStatus: 'ahead', verifyConclusions: ['success'] };
  test('P: an ancestor of main with a green verify is accepted', () => {
    expect(checkRollback(ok).ok).toBe(true);
    expect(checkRollback({ ...ok, compareStatus: 'identical' }).ok).toBe(true);
  });
  test('N: a short or malformed sha is refused', () => {
    expect(checkRollback({ ...ok, sha: 'abc1234' }).ok).toBe(false);
    expect(checkRollback({ ...ok, sha: `${A}; rm -rf /` }).ok).toBe(false);
  });
  test('N: a sha that is not an ancestor of main is refused', () => {
    expect(checkRollback({ ...ok, compareStatus: 'diverged' }).ok).toBe(false);
    expect(checkRollback({ ...ok, compareStatus: 'behind' }).ok).toBe(false);
    expect(checkRollback({ ...ok, compareStatus: 'not found' }).ok).toBe(false);
  });
  test('N: a sha without a successful verify is refused', () => {
    expect(checkRollback({ ...ok, verifyConclusions: [] }).ok).toBe(false);
    expect(checkRollback({ ...ok, verifyConclusions: ['failure', 'cancelled'] }).ok).toBe(false);
  });
});

describe('deploy guard: Pages tip check', () => {
  test('P: the main tip is published', () => {
    expect(decideTip({ sha: A, mainTip: A })).toMatchObject({ deploy: true });
  });
  test('N: an older sha is not published', () => {
    expect(decideTip({ sha: A, mainTip: B })).toMatchObject({ deploy: false });
  });
});
