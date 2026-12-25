#!/usr/bin/env node
// Workflow lint (WP-012; QG-08, QG-14; TH-024, TH-037, TH-038) over .github/workflows and .github/actions.
// Fails on: an action not pinned to a full commit SHA with a version comment; a workflow without top-level
// `permissions`; `permissions: write-all`; any `pull_request_target`; a `secrets.` reference in a workflow that runs on
// `pull_request`. A negative self-test runs first on synthetic workflows. Exit 0 = pass.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Task 718: the Expo token and the EAS CLI belong to the one manual workflow `eas-build.yml` and to no other file.
export const EAS_WORKFLOW = '.github/workflows/eas-build.yml';
const EXPO_LOGIN = /EXPO_TOKEN|\beas-cli\b|\beas (?:login|build|submit)\b|\bexpo login\b/;

// The CLI is the exact devDependency of apps/mobile: the lockfile holds its pin and those of its dependencies.
const EAS_PIN = /^ {6}eas-cli:\n {8}specifier: \d+\.\d+\.\d+\n/m;
const readLock = () => (existsSync('pnpm-lock.yaml') ? readFileSync('pnpm-lock.yaml', 'utf8') : '');

export function lintWorkflow(file, text, { isWorkflow, lock = readLock() }) {
  const errors = [];
  const lines = text.split('\n');
  lines.forEach((line, i) => {
    const code = /^\s*#/.test(line) ? '' : line.replace(/\s+#.*$/, '');
    const m = code.match(/^\s*(?:-\s+)?uses:\s*['"]?([^'"\s]+)/);
    if (m) {
      const ref = m[1];
      if (ref.startsWith('./')) return;
      if (ref.startsWith('docker://')) {
        if (!/@sha256:[0-9a-f]{64}$/.test(ref))
          errors.push(`${file}:${i + 1}: docker action not pinned by digest: ${ref}`);
        return;
      }
      if (!/^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/.test(ref))
        errors.push(`${file}:${i + 1}: action not pinned to a SHA: ${ref}`);
      else if (!/#\s*v\d/.test(line)) errors.push(`${file}:${i + 1}: pinned action lacks a version comment: ${ref}`);
    }
    if (/pull_request_target/.test(code)) errors.push(`${file}:${i + 1}: pull_request_target is not allowed`);
    if (/permissions:\s*write-all/.test(code)) errors.push(`${file}:${i + 1}: permissions: write-all is not allowed`);
  });
  if (file !== EAS_WORKFLOW) {
    lines.forEach((line, i) => {
      if (!/^\s*#/.test(line) && EXPO_LOGIN.test(line))
        errors.push(`${file}:${i + 1}: an Expo token or EAS command outside ${EAS_WORKFLOW}`);
    });
  } else if (isWorkflow) {
    const trigger = text.match(/^on:\n((?:[ \t]+.*\n|\n)*)/m)?.[1] ?? '';
    const events = [...trigger.matchAll(/^ {2}([a-z_]+):/gm)].map((m) => m[1]);
    if (events.length !== 1 || events[0] !== 'workflow_dispatch')
      errors.push(`${file}: the EAS build workflow must run on workflow_dispatch only`);
    if (!/^ {4}environment: mobile-build$/m.test(text))
      errors.push(`${file}: the job must use environment mobile-build`);
    if (/^permissions:\n {2}contents: read\n(?! {2}\S)/m.test(text) === false)
      errors.push(`${file}: top-level permissions must be contents: read only`);
    if (
      !/--no-wait/.test(text) ||
      !/\bpnpm exec eas build\b/.test(text) ||
      /\bdlx\b|eas-cli@/.test(text) ||
      !EAS_PIN.test(lock)
    )
      errors.push(
        `${file}: eas build must be \`pnpm exec eas\` with an exact eas-cli pin in the lockfile and --no-wait`,
      );
    const tokens = [...text.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((m) => m[1]);
    if (tokens.some((n) => n !== 'EXPO_TOKEN')) errors.push(`${file}: EXPO_TOKEN must be the only secret`);
  }
  if (isWorkflow) {
    if (!lines.some((l) => /^permissions:/.test(l))) errors.push(`${file}: no top-level permissions block`);
    const onPullRequest = /^on:[\s\S]*?\bpull_request\b/m.test(text);
    if (onPullRequest && /\$\{\{\s*secrets\./.test(text))
      errors.push(`${file}: a workflow that runs on pull_request references secrets`);
  }
  return errors;
}

function selfTest() {
  const bad = [
    [
      'unpinned tag',
      'on: push\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: actions/checkout@v4\n',
    ],
    ['short sha', 'on: push\npermissions: {}\njobs:\n  a:\n    steps:\n      - uses: actions/checkout@3d3c42e # v7\n'],
    ['no version comment', `on: push\npermissions: {}\njobs:\n  a:\n    steps:\n      - uses: a/b@${'a'.repeat(40)}\n`],
    ['no permissions', `on: push\njobs:\n  a:\n    steps:\n      - uses: a/b@${'a'.repeat(40)} # v1\n`],
    ['pull_request_target', 'on:\n  pull_request_target:\npermissions: {}\n'],
    ['write-all', 'on: push\npermissions: write-all\n'],
    ['secret on pull_request', 'on:\n  pull_request:\npermissions: {}\nenv:\n  K: ${{ secrets.K }}\n'],
    ['expo token elsewhere', 'on: push\npermissions: {}\nenv:\n  T: ${{ secrets.EXPO_TOKEN }}\n'],
    ['eas build elsewhere', 'on: push\npermissions: {}\njobs:\n  a:\n    steps:\n      - run: npx eas-cli build\n'],
  ];
  const eas = (over = {}) => {
    const parts = {
      on: 'on:\n  workflow_dispatch:\n    inputs:\n      a:\n        type: string\n',
      perm: 'permissions:\n  contents: read\n',
      env: '    environment: mobile-build\n',
      run: '        run: pnpm exec eas build --no-wait\n          # x\n',
      secret: '        EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}\n',
      ...over,
    };
    return `name: x\n${parts.on}${parts.perm}jobs:\n  b:\n${parts.env}    steps:\n      - env:\n${parts.secret}${parts.run}`;
  };
  const badEas = [
    ['eas: push trigger', eas({ on: 'on:\n  workflow_dispatch:\n  push:\n' })],
    ['eas: no environment', eas({ env: '' })],
    ['eas: extra permission', eas({ perm: 'permissions:\n  contents: read\n  id-token: write\n' })],
    ['eas: cli outside the lockfile', eas({ run: '        run: pnpm dlx eas-cli@28.5.0 build --no-wait\n' })],
    ['eas: waits', eas({ run: '        run: pnpm exec eas build\n' })],
    ['eas: other secret', eas({ secret: '        K: ${{ secrets.OTHER }}\n' })],
  ];
  const good = `on:\n  pull_request:\npermissions:\n  contents: read\njobs:\n  a:\n    steps:\n      - uses: ./.github/actions/setup\n      - uses: a/b@${'a'.repeat(40)} # v1.2.3\n`;
  const failures = bad
    .filter(([, text]) => lintWorkflow('fixture.yml', text, { isWorkflow: true }).length === 0)
    .map(([label]) => `self-test: ${label} was not rejected`);
  for (const [label, text] of badEas)
    if (lintWorkflow(EAS_WORKFLOW, text, { isWorkflow: true }).length === 0)
      failures.push(`self-test: ${label} was not rejected`);
  const goodEas = lintWorkflow(EAS_WORKFLOW, eas(), { isWorkflow: true });
  if (goodEas.length) failures.push(`self-test: a valid EAS workflow was rejected: ${goodEas.join('; ')}`);
  const goodErrors = lintWorkflow('fixture.yml', good, { isWorkflow: true });
  if (goodErrors.length) failures.push(`self-test: a valid workflow was rejected: ${goodErrors.join('; ')}`);
  return failures;
}

const walk = (d) =>
  existsSync(d)
    ? readdirSync(d).flatMap((n) => {
        const p = join(d, n);
        return statSync(p).isDirectory() ? walk(p) : /\.ya?ml$/.test(p) ? [p] : [];
      })
    : [];

const failures = selfTest();
if (failures.length) {
  console.error(failures.join('\n'));
  process.exit(1);
}
const workflows = walk('.github/workflows');
const actions = walk('.github/actions');
const errors = [
  ...workflows.flatMap((f) => lintWorkflow(f, readFileSync(f, 'utf8'), { isWorkflow: true })),
  ...actions.flatMap((f) => lintWorkflow(f, readFileSync(f, 'utf8'), { isWorkflow: false })),
];
if (workflows.length === 0) errors.push('no workflow found under .github/workflows');
if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`FAIL workflows: ${errors.length} problem(s)`);
  process.exit(1);
}
console.log(
  `workflows: self-test pass; ${workflows.length} workflows and ${actions.length} local actions pinned and least-privilege`,
);
