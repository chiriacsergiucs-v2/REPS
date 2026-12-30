#!/usr/bin/env node
// Whether a push to `main` holds exactly the files its pull request's green CI run already tested (owner request
// 2026-12-30, CI speed). `verify` ends a green pull request run by uploading an artifact named after the git tree it
// tested. The same tree on `main` needs no second run, but only on top of a verified commit: GREEN_BASE (main-safe.mjs)
// must be the commit just before this push, or a failure between them would be skipped over. Fail-closed: any error or
// doubt is false.
import { execFileSync } from 'node:child_process';
import { isMain } from '../lib/is-main.mjs';

const SHA = /^[0-9a-f]{40}$/;

/**
 * Pure decision. `artifacts` are the API's artifacts of that name, `runOf` reads one's workflow run. Only a completed,
 * successful pull-request run of ci.yml from this repository itself counts.
 */
export function isVerified({ greenBase, before, tree, artifacts, runOf }) {
  if (!SHA.test(greenBase ?? '') || greenBase !== before || !SHA.test(tree ?? '')) return false;
  return artifacts.some((artifact) => {
    const { id, repository_id: repository, head_repository_id: head } = artifact.workflow_run ?? {};
    if (artifact.name !== `verified-tree-${tree}` || artifact.expired !== false || !id || repository !== head)
      return false;
    const run = runOf(id);
    return (
      run.conclusion === 'success' &&
      run.event === 'pull_request' &&
      run.path?.split('@')[0] === '.github/workflows/ci.yml'
    );
  });
}

// Usage (CI): GREEN_BASE, PUSH_BEFORE, GITHUB_REPOSITORY and GH_TOKEN set; prints true or false.
if (isMain(import.meta.url)) {
  let result = false;
  try {
    const { GREEN_BASE: greenBase, PUSH_BEFORE: before, GITHUB_REPOSITORY: repo } = process.env;
    const api = (path) =>
      JSON.parse(execFileSync('gh', ['api', `repos/${repo}/actions/${path}`], { encoding: 'utf8' }));
    const tree = execFileSync('git', ['rev-parse', 'HEAD^{tree}'], { encoding: 'utf8' }).trim();
    const { artifacts } = api(`artifacts?name=verified-tree-${tree}&per_page=20`);
    result = isVerified({ greenBase, before, tree, artifacts, runOf: (id) => api(`runs/${id}`) });
  } catch (error) {
    console.error(String(error));
  }
  console.log(String(result));
}
