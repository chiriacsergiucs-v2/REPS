#!/usr/bin/env node
// The main-push skip decision (`main_safe`) of the CI `changes` job (QG-01, T-218; Task 549, was G-121). A push to `main`
// may use the impact matcher's exemptions only when every condition holds: a plain push to `refs/heads/main`, not
// forced, whose `before` is a full sha and an ancestor of HEAD, whose predecessor CI run on `main` succeeded, and whose
// commit belongs to exactly one merged, non-release pull request into `main`. Anything else, including any error or a
// missing or pending run, is `false` and the push runs every stage. The decision is fail-closed by construction.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const SHA = /^[0-9a-f]{40}$/;

/**
 * Pure decision. Every input is a value already read; `isAncestor`, `previousSuccess` and `ordinary` are thunks so the
 * CLI makes the git and API calls only when the earlier conditions hold, in the order of the former inline shell.
 * Returns true only when every condition is exactly true.
 */
export function decideMainSafe({ event, ref, forced, before, isAncestor, previousSuccess, ordinary }) {
  if (event !== 'push' || ref !== 'refs/heads/main' || forced !== 'false' || !SHA.test(before ?? '')) return false;
  if (call(isAncestor) !== true) return false;
  // A failed, pending or missing predecessor must not let an unverified product change inherit an exemption.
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

/** The checks the CLI runs against git and the GitHub REST API, from the CI environment. */
export function fromEnvironment(env = process.env) {
  const repo = env.GITHUB_REPOSITORY;
  const before = env.PUSH_BEFORE;
  return {
    event: env.EVENT,
    ref: env.GITHUB_REF,
    forced: env.PUSH_FORCED,
    before,
    isAncestor: () => {
      execFileSync('git', ['merge-base', '--is-ancestor', before, 'HEAD'], { stdio: 'ignore' });
      return true;
    },
    previousSuccess: () =>
      ghBool(
        `repos/${repo}/actions/workflows/ci.yml/runs?head_sha=${before}&branch=main&event=push&per_page=1`,
        '.workflow_runs[0].conclusion == "success"',
      ),
    ordinary: () =>
      ghBool(
        `repos/${repo}/commits/${env.GITHUB_SHA}/pulls`,
        'length == 1 and (.[0] | .merged_at != null and .base.ref == "main" and (.head.ref | startswith("release/") | not) and ([.labels[].name] | any(. == "release" or . == "release-candidate") | not))',
      ),
  };
}

// Usage (CI): EVENT, GITHUB_REF, PUSH_FORCED, PUSH_BEFORE, GITHUB_REPOSITORY, GITHUB_SHA and GH_TOKEN set; prints true
// or false. Any error prints false.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let result = false;
  try {
    result = decideMainSafe(fromEnvironment());
  } catch (error) {
    console.error(String(error));
  }
  console.log(String(result));
}
