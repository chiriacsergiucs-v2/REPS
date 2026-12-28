#!/usr/bin/env node
// Failure reporter for `verify` (WP-012; QG-27): lists each step outcome and every failed test with its T-### ids,
// linked to docs/flow-06/test-matrix.md. Reads Vitest JSON reports from the directory given as the first argument and
// step outcomes from $STEPS (`toJSON(steps)`). Writes Markdown to stdout and, in CI, to $GITHUB_STEP_SUMMARY. Reporting only: exit 0
// unless the reports cannot be read; the pass/fail decision is the `verify` job itself (a failed step fails it).
import { appendFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { isMain } from '../lib/is-main.mjs';

const T_ID = /\bT-\d{3}\b/g;

export function failedTests(report) {
  const out = [];
  for (const file of report.testResults ?? []) {
    const failing = (file.assertionResults ?? []).filter((a) => a.status === 'failed');
    for (const a of failing) {
      const name = a.fullName || [...(a.ancestorTitles ?? []), a.title].join(' ');
      out.push({ file: file.name, name, ids: [...new Set(`${name} ${file.name}`.match(T_ID) ?? [])] });
    }
    if (file.status === 'failed' && failing.length === 0) {
      const name = `file failed to run: ${(file.message || 'no message').split('\n')[0]}`;
      out.push({ file: file.name, name, ids: [...new Set(String(file.name).match(T_ID) ?? [])] });
    }
  }
  return out;
}

export function render(steps, failures, matrixUrl) {
  const lines = ['## CI result', '', '| Step | Result |', '| --- | --- |'];
  for (const [id, v] of Object.entries(steps)) lines.push(`| ${id} | ${v?.outcome ?? 'missing'} |`);
  lines.push('');
  if (failures.length === 0) {
    lines.push('No failed tests in the uploaded reports.');
    return lines.join('\n');
  }
  lines.push(`### Failed tests (${failures.length})`, '', '| T-### | Test | File |', '| --- | --- | --- |');
  for (const f of failures) {
    const ids = f.ids.length ? f.ids.map((id) => `[${id}](${matrixUrl})`).join(', ') : 'no T-id';
    lines.push(`| ${ids} | ${f.name.replaceAll('|', '\\|')} | ${f.file} |`);
  }
  return lines.join('\n');
}

function reportFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? reportFiles(p) : p.endsWith('.json') ? [p] : [];
  });
}

if (isMain(import.meta.url)) {
  const dir = process.argv[2] ?? 'reports';
  let steps = {};
  try {
    steps = JSON.parse(process.env.STEPS ?? '{}');
  } catch {
    console.error('report: STEPS is not JSON');
  }
  const files = reportFiles(dir);
  const failures = files.flatMap((f) => failedTests(JSON.parse(readFileSync(f, 'utf8'))));
  const { GITHUB_SERVER_URL: s, GITHUB_REPOSITORY: r, GITHUB_SHA: sha } = process.env;
  const matrixUrl = s && r && sha ? `${s}/${r}/blob/${sha}/docs/flow-06/test-matrix.md` : 'docs/flow-06/test-matrix.md';
  const md = `${render(steps, failures, matrixUrl)}\n\nTest reports read: ${files.length ? files.join(', ') : 'none'}\n`;
  process.stdout.write(md);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
}
