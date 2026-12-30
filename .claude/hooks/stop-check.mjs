// Stop hook: before the session ends a turn, checks the files changed since HEAD with the
// repository's own Prettier and linter. A failure blocks the stop once (exit 2) and names the files;
// the second stop passes (`stop_hook_active`), so a broken environment cannot loop the session.
// Skips when dependencies are not installed. Type-check and tests stay in the Commands table: too slow here.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const LINTER = ['eslint', '--max-warnings', '0', '--no-warn-ignored'];
const LINTED = /\.(?:[cm]?[jt]sx?)$/;

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let input = {};
try {
  input = JSON.parse(raw);
} catch {
  process.exit(0);
}
if (input.stop_hook_active) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const bin = (name) => path.join(root, 'node_modules/.bin', name);
const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout ?? '';

const files = [
  ...new Set(
    (git('diff', '--name-only', 'HEAD') + git('ls-files', '--others', '--exclude-standard'))
      .split('\n')
      .filter((f) => f && existsSync(path.join(root, f)))
      // `./` keeps a file whose name starts with a dash from being read as an option.
      .map((f) => `./${f}`),
  ),
];
if (files.length === 0 || !existsSync(bin('prettier'))) process.exit(0);

const problems = [];
const run = (label, cmd, args) => {
  const r = spawnSync(cmd, args, { cwd: root, encoding: 'utf8' });
  if (r.status) problems.push(`${label}:\n${(r.stdout + r.stderr).trim().split('\n').slice(-30).join('\n')}`);
};

run('Format (fix with pnpm format)', bin('prettier'), ['--check', '--ignore-unknown', ...files]);
const linted = files.filter((f) => LINTED.test(f));
if (linted.length > 0 && existsSync(bin(LINTER[0]))) {
  run('Lint', bin(LINTER[0]), [...LINTER.slice(1), ...linted]);
}

if (problems.length > 0) {
  process.stderr.write(
    `Changed files fail the fast checks. Fix them, or say why they cannot be fixed.\n\n${problems.join('\n\n')}` + '\n',
  );
  process.exit(2);
}
