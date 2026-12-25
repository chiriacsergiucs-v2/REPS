#!/usr/bin/env node
// Deploy guard (WP-080; ADR-019, RV4-008, QG-14). Decides which commit `.github/workflows/deploy.yml` may deploy and
// writes `deploy`, `sha` and `mode` to $GITHUB_OUTPUT. Reads only the event payload and the GitHub API with the job's
// own token (contents: read, checks: read); no environment secret.
//   workflow_run (CI completed on main): deploy only when CI succeeded on a push and its sha is the `main` tip now;
//     otherwise `deploy=false` with the reason (not a failure: a newer push deploys instead).
//   workflow_dispatch (rollback, input `sha`): the sha must be a full 40-hex commit, an ancestor of (or equal to) `main`,
//     with a recorded successful `verify` check run; otherwise exit 1 with the reason (fail closed).
//   --verified (eas-build.yml): exit 1 unless GITHUB_SHA has a successful `verify` check run (fail closed).
//   --tip (pages.yml, env PAGES_SHA): `deploy=true` when PAGES_SHA is empty (a run by hand) or is the `main` tip now.
import { appendFileSync, readFileSync } from 'node:fs';
import { isMain } from '../lib/is-main.mjs';

const SHA = /^[0-9a-f]{40}$/;

/** A sha and the current main tip → { deploy, reason }. */
export function decideTip({ sha, mainTip }) {
  if (sha !== mainTip)
    return { deploy: false, reason: `CI sha ${sha} is no longer the main tip (${mainTip}); a newer run deploys` };
  return { deploy: true, reason: `${sha} is the main tip` };
}

/** Conclusions of a sha's `verify` check runs → { ok, reason }. */
export function checkVerified({ sha, verifyConclusions }) {
  if (!verifyConclusions.includes('success'))
    return {
      ok: false,
      reason: `${sha} has no successful verify check run (found: ${verifyConclusions.join(', ') || 'none'})`,
    };
  return { ok: true, reason: `${sha} has a green verify` };
}

/** workflow_run payload + current main tip → { deploy, sha, reason }. */
export function decideMain({ conclusion, event, headBranch, headSha, mainTip }) {
  if (event !== 'push' || headBranch !== 'main')
    return { deploy: false, reason: `CI run is not a push to main (${event} on ${headBranch})` };
  if (conclusion !== 'success') return { deploy: false, reason: `CI on ${headSha} concluded ${conclusion}` };
  if (!SHA.test(headSha ?? '')) return { deploy: false, reason: `CI run has no usable head sha (${headSha})` };
  const tip = decideTip({ sha: headSha, mainTip });
  if (!tip.deploy) return tip;
  return { deploy: true, sha: headSha, reason: `CI succeeded on the main tip ${headSha}` };
}

/** Rollback input + GitHub answers → { ok, reason }. `compareStatus` is the compare API status of `sha...main`. */
export function checkRollback({ sha, compareStatus, verifyConclusions }) {
  if (!SHA.test(sha ?? '')) return { ok: false, reason: `rollback sha must be a full 40-hex commit id, got "${sha}"` };
  if (compareStatus !== 'ahead' && compareStatus !== 'identical')
    return { ok: false, reason: `${sha} is not an ancestor of main (compare status: ${compareStatus})` };
  const verified = checkVerified({ sha, verifyConclusions });
  if (!verified.ok) return verified;
  return { ok: true, reason: `${sha} is on main with a green verify` };
}

async function api(path) {
  const { GITHUB_API_URL = 'https://api.github.com', GITHUB_TOKEN } = process.env;
  if (!GITHUB_TOKEN) throw new Error('GITHUB_TOKEN is not set');
  const res = await fetch(`${GITHUB_API_URL}${path}`, {
    headers: { authorization: `Bearer ${GITHUB_TOKEN}`, accept: 'application/vnd.github+json' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub API ${path}: HTTP ${res.status}`);
  return res.json();
}

async function verifyConclusionsOf(repo, sha) {
  const checks = await api(`/repos/${repo}/commits/${sha}/check-runs?check_name=verify&per_page=100`);
  return (checks?.check_runs ?? []).map((c) => c.conclusion ?? c.status);
}

function output(values) {
  const lines = Object.entries(values).map(([k, v]) => `${k}=${v}`);
  console.log(lines.join('\n'));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join('\n')}\n`);
}

async function main() {
  const { GITHUB_EVENT_NAME: eventName, GITHUB_REPOSITORY: repo, GITHUB_EVENT_PATH } = process.env;
  if (!repo) throw new Error('GITHUB_REPOSITORY is not set');
  if (process.argv[2] === '--verified') {
    const sha = process.env.GITHUB_SHA ?? '';
    const result = checkVerified({ sha, verifyConclusions: await verifyConclusionsOf(repo, sha) });
    if (!result.ok) {
      console.error(`::error::build refused: ${result.reason}`);
      process.exit(1);
    }
    console.log(result.reason);
    return;
  }
  if (process.argv[2] === '--tip') {
    const sha = (process.env.PAGES_SHA ?? '').trim();
    const decision = sha
      ? decideTip({ sha, mainTip: (await api(`/repos/${repo}/branches/main`))?.commit?.sha })
      : { deploy: true, reason: 'run by hand: publishing the chosen ref' };
    console.log(decision.reason);
    output({ deploy: decision.deploy });
    return;
  }
  if (eventName === 'workflow_run') {
    const run = JSON.parse(readFileSync(GITHUB_EVENT_PATH, 'utf8')).workflow_run;
    const branch = await api(`/repos/${repo}/branches/main`);
    const decision = decideMain({
      conclusion: run.conclusion,
      event: run.event,
      headBranch: run.head_branch,
      headSha: run.head_sha,
      mainTip: branch?.commit?.sha,
    });
    console.log(decision.reason);
    output({ deploy: decision.deploy, sha: decision.sha ?? '', mode: 'main' });
    return;
  }
  if (eventName === 'workflow_dispatch') {
    const sha = (process.env.ROLLBACK_SHA ?? '').trim();
    let compareStatus = 'invalid';
    let verifyConclusions = [];
    if (SHA.test(sha)) {
      const compare = await api(`/repos/${repo}/compare/${sha}...main`);
      compareStatus = compare?.status ?? 'not found';
      verifyConclusions = await verifyConclusionsOf(repo, sha);
    }
    const result = checkRollback({ sha, compareStatus, verifyConclusions });
    if (!result.ok) {
      console.error(`::error::rollback refused: ${result.reason}`);
      process.exit(1);
    }
    console.log(result.reason);
    output({ deploy: true, sha, mode: 'rollback' });
    return;
  }
  console.error(`::error::deploy guard: unsupported event ${eventName}`);
  process.exit(1);
}

if (isMain(import.meta.url)) {
  main().catch((error) => {
    console.error(`::error::deploy guard: ${error.message}`);
    process.exit(1);
  });
}
