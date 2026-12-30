#!/usr/bin/env node
// The main-push skip decision (`main_safe`) of the CI `changes` job (QG-01, T-218; Task 549, was G-121). A push to `main`
// may use the impact matcher's exemptions only when every condition holds: a plain push to `refs/heads/main`, not
// forced, with an earlier commit of `main` whose CI run succeeded (the base: everything after it is checked, so a failed
// or pending run in between is never skipped over), and every commit since that base belongs to exactly one merged,
// non-release pull request into `main`. Anything else, including any error, prints nothing and the push runs every
// stage. The decision is fail-closed by construction.
import { execFileSync } from 'node:child_process';
import { isMain } from '../lib/is-main.mjs';

const SHA = /^[0-9a-f]{40}$/;

/**
 * Pure decision. Every input is a value already read; `isAncestor`, `previousSuccess` and `ordinary` are thunks so the
 * CLI makes the git and API calls only when the earlier conditions hold, in the order of the former inline shell.
 * Returns true only when every condition is exactly true.
 */
export function decideMainSafe({ event, ref, forced, before, isAncestor, previousSuccess, ordinary }) {
  if (event !== 'push' || ref !== 'refs/heads/main' || forced !== 'false' || !SHA.test(before ?? '')) return false;
  if (call(isAncestor) !== true) return false;
  // Without a verified base, an unverified product change could inherit an exemption.
  if (call(previousSuccess) !== true) return false;
  // A release merge or ambiguous association must be fully verified, even if the files look isolated.
  return call(ordinary) === true;
}

function call(thunk) {
  try {
    return typeof thunk === 'function' ? thunk() : thunk;
  } catch {
    return false;
  }
}

const ghBool = (path, jq) =>
  execFileSync('gh', ['api', path, '--jq', jq], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim() ===
  'true';

/** The newest of `shas` (newest first) that is an ancestor of HEAD and not HEAD itself, or undefined. */
export function greenBase(shas, head, isAncestor) {
  return shas.find((sha) => SHA.test(sha) && sha !== head && isAncestor(sha));
}

// More commits than this since the last green run: check everything.
const MAX_COMMITS = 20;

/** The checks the CLI runs against git and the GitHub REST API, from the CI environment. */
export function fromEnvironment(env = process.env) {
  const repo = env.GITHUB_REPOSITORY;
  const isAncestor = (sha) => {
    try {
      execFileSync('git', ['merge-base', '--is-ancestor', sha, 'HEAD'], { stdio: 'ignore' });
      return true;
    } catch {
      return false;
    }
  };
  const green = execFileSync(
    'gh',
    [
      'api',
      `repos/${repo}/actions/workflows/ci.yml/runs?branch=main&event=push&status=success&per_page=20`,
      '--jq',
      '.workflow_runs[].head_sha',
    ],
    { encoding: 'utf8' },
  );
  const before = greenBase(green.trim().split('\n'), env.GITHUB_SHA, isAncestor);
  return {
    event: env.EVENT,
    ref: env.GITHUB_REF,
    forced: env.PUSH_FORCED,
    before,
    isAncestor: () => isAncestor(before),
    previousSuccess: () => before !== undefined,
    ordinary: () => {
      const commits = execFileSync('git', ['rev-list', '--first-parent', `${before}..HEAD`], { encoding: 'utf8' })
        .trim()
        .split('\n');
      return (
        commits.length <= MAX_COMMITS &&
        commits.every((sha) =>
          ghBool(
            `repos/${repo}/commits/${sha}/pulls`,
            'length == 1 and (.[0] | .merged_at != null and .base.ref == "main" and (.head.ref | startswith("release/") | not) and ([.labels[].name] | any(. == "release" or . == "release-candidate") | not))',
          ),
        )
      );
    },
  };
}

// Usage (CI): EVENT, GITHUB_REF, PUSH_FORCED, GITHUB_REPOSITORY, GITHUB_SHA and GH_TOKEN set; prints the base sha to
// compare with, or nothing when the push must run every stage. Any error prints nothing.
if (isMain(import.meta.url)) {
  let base = '';
  try {
    const input = fromEnvironment();
    if (decideMainSafe(input)) base = input.before;
  } catch (error) {
    console.error(String(error));
  }
  console.log(base);
}
