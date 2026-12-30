#!/usr/bin/env node
// Whether a push to `main` holds exactly the files its pull request's green CI run already tested (owner request
// 2026-12-30, CI speed). `verify` ends a green run of a pull request into `main` by uploading an artifact named after the
// git tree it tested. The same tree on `main` needs no second run, but only
//   - on top of a verified commit: GREEN_BASE (main-safe.mjs) is the commit just before this push, or a failure between
//     them would be skipped over;
//   - from a run on the head of the one pull request this push merged;
//   - when the push changes nothing that defines a check, so a pull request cannot vouch for its own weaker checks.
// Fail-closed: any error or doubt is false.
import { execFileSync } from 'node:child_process';
import { isMain } from '../lib/is-main.mjs';

const SHA = /^[0-9a-f]{40}$/;

// What decides, defines or runs the checks: workflows, scripts, manifests and tool configs.
const CI_FILES =
  /^(?:\.github\/|scripts\/|supabase\/scripts\/|\.claude\/(?:scripts|hooks)\/|\.npmrc$|\.prettier|pnpm-|patches\/|(?:.+\/)?(?:package|tsconfig[^/]*)\.json$|(?:.+\/)?[^/]+\.config\.[cm]?[jt]s$)/;

/** The head of the one pull request merged into `main` by this commit, or undefined. */
export function mergedHead(pulls) {
  const [pull] = pulls;
  return pulls.length === 1 && pull.merged_at && pull.base.ref === 'main' ? pull.head.sha : undefined;
}

/**
 * Pure decision. `changed` are the files of this push, `head` the merged pull request's head, `artifacts` the API's
 * artifacts of that name and `runOf` reads one's workflow run. Only a completed, successful pull-request run of ci.yml
 * on that head, from this repository itself, counts.
 */
export function isVerified({ greenBase, before, tree, changed, head, artifacts, runOf }) {
  if (![greenBase, tree, head].every((sha) => SHA.test(sha ?? '')) || greenBase !== before) return false;
  if (changed.length === 0 || changed.some((file) => CI_FILES.test(file))) return false;
  return artifacts.some((artifact) => {
    const { id, repository_id: repository, head_repository_id: from } = artifact.workflow_run ?? {};
    if (artifact.name !== `verified-tree-${tree}` || artifact.expired !== false || !id || repository !== from)
      return false;
    const run = runOf(id);
    return (
      run.head_sha === head &&
      run.conclusion === 'success' &&
      run.event === 'pull_request' &&
      run.path?.split('@')[0] === '.github/workflows/ci.yml'
    );
  });
}

// Usage (CI): GREEN_BASE, PUSH_BEFORE, GITHUB_REPOSITORY, GITHUB_SHA and GH_TOKEN set; prints true or false.
if (isMain(import.meta.url)) {
  let result = false;
  try {
    const { GREEN_BASE: greenBase, PUSH_BEFORE: before, GITHUB_REPOSITORY: repo, GITHUB_SHA: sha } = process.env;
    const api = (path) => JSON.parse(execFileSync('gh', ['api', `repos/${repo}/${path}`], { encoding: 'utf8' }));
    const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
    const tree = git('rev-parse', 'HEAD^{tree}');
    result = isVerified({
      greenBase,
      before,
      tree,
      // -z: git quotes a non-ASCII path otherwise, and the pattern above would miss it.
      changed: git('diff', '--name-only', '--no-renames', '-z', greenBase, 'HEAD').split('\0').filter(Boolean),
      head: mergedHead(api(`commits/${sha}/pulls`)),
      artifacts: api(`actions/artifacts?name=verified-tree-${tree}&per_page=20`).artifacts,
      runOf: (id) => api(`actions/runs/${id}`),
    });
  } catch (error) {
    console.error(String(error));
  }
  console.log(String(result));
}
