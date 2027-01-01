// Stop hook: before the session ends a turn, checks the files changed since HEAD with the
// repository's own formatter and linter (Biome, or Prettier with ESLint or Oxlint). A failure blocks
// the stop once (exit 2) and shows the output; the second stop passes (`stop_hook_active`), so a
// broken environment cannot loop the session. Skips when dependencies are not installed. When
// TypeScript changed and those pass, it also runs the repository's `typecheck` script for at most 100
// seconds; running out of time is not a failure. It is also the SubagentStop hook of Haiku workers, and only
// there runs the related unit tests (at most 150 seconds; UI tests are too slow here); other tests stay in the Commands table: too slow here.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const LINTED = /\.[cm]?[jt]sx?$/;

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let input = {};
try {
  input = JSON.parse(raw);
} catch {
  process.exit(0);
}
if (input.stop_hook_active) process.exit(0);

// As a SubagentStop hook it checks only the builder and any Haiku agent that could have written a file (Edit, Write or
// Bash; never Explore): a worker's "done" is only a claim. An unreadable transcript skips the check.
const haikuWriter = (file) => {
  try {
    const messages = readFileSync(file, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line).message ?? {});
    const edited = (block) => block.type === 'tool_use' && ['Edit', 'Write', 'Bash'].includes(block.name);
    return (
      messages.some((m) => m.model?.startsWith('claude-haiku')) &&
      messages.some((m) => Array.isArray(m.content) && m.content.some(edited))
    );
  } catch {
    return false;
  }
};
const subagent = input.hook_event_name === 'SubagentStop';
const worker =
  input.agent_type === 'builder' ||
  (subagent && input.agent_type !== 'Explore' && haikuWriter(input.agent_transcript_path));
if (subagent && !worker) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const bin = (name) => path.join(root, 'node_modules/.bin', name);
const git = (...args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).stdout ?? '';

const changed =
  git('diff', '--name-only', '--relative', '-z', 'HEAD') + git('ls-files', '--others', '--exclude-standard', '-z');
const files = [...new Set(changed.split('\0'))]
  .filter((file) => file && existsSync(path.join(root, file)))
  // `./` keeps a file whose name starts with a dash from being read as an option.
  .map((file) => `./${file}`);
if (files.length === 0) process.exit(0);

const manifest = path.join(root, 'package.json');
const scripts = existsSync(manifest) ? (JSON.parse(readFileSync(manifest, 'utf8')).scripts ?? {}) : {};

const problems = [];
const report = (label, result) => {
  const output = (result.stdout + result.stderr).trim().split('\n').slice(-30).join('\n');
  problems.push(`${label}:\n${output}`);
};
const run = (label, name, args) => {
  const result = spawnSync(bin(name), args, { cwd: root, encoding: 'utf8' });
  if (result.status) report(label, result);
};

if (existsSync(bin('biome'))) {
  const flags = ['--files-ignore-unknown=true', '--no-errors-on-unmatched'];
  run('Format and lint', 'biome', ['check', ...flags, ...files]);
} else {
  if (existsSync(bin('prettier'))) {
    run('Format', 'prettier', ['--check', '--ignore-unknown', ...files]);
  }
  const linted = files.filter((file) => LINTED.test(file));
  if (linted.length > 0 && existsSync(bin('eslint'))) {
    // Warnings fail here only where the repository's own lint script makes them fail.
    const strict = /--max-warnings[ =]0/.test(scripts.lint ?? '') ? ['--max-warnings', '0'] : [];
    run('Lint', 'eslint', [...strict, '--no-warn-ignored', ...linted]);
  } else if (linted.length > 0 && existsSync(bin('oxlint'))) {
    run('Lint', 'oxlint', ['--no-error-on-unmatched-pattern', ...linted]);
  }
}

const typed = files.some((file) => /\.[cm]?tsx?$/.test(file));
if (problems.length === 0 && typed && scripts.typecheck && existsSync(bin('tsc'))) {
  const manager = existsSync(path.join(root, 'pnpm-lock.yaml')) ? 'pnpm' : 'npm';
  // Cloud images keep Node 24 here, outside the default path.
  const PATH = existsSync('/opt/node24/bin') ? `/opt/node24/bin:${process.env.PATH}` : process.env.PATH;
  const result = spawnSync('timeout', ['-k', '5', '100', manager, 'run', 'typecheck'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, PATH },
  });
  // 124 and 137: `timeout` stopped it.
  if (result.status && ![124, 137].includes(result.status)) report('Type-check', result);
}

const code = files.filter((file) => LINTED.test(file));
if (problems.length === 0 && worker && code.length > 0 && existsSync(bin('vitest'))) {
  const PATH = existsSync('/opt/node24/bin') ? `/opt/node24/bin:${process.env.PATH}` : process.env.PATH;
  const args = ['-k', '5', '150', bin('vitest'), 'related', '--run', '--project', 'unit', '--passWithNoTests', ...code];
  const result = spawnSync('timeout', args, { cwd: root, encoding: 'utf8', env: { ...process.env, PATH } });
  // A run cut off by the limit proves nothing: say so once rather than pass silently.
  if ([124, 137].includes(result.status))
    problems.push('Related tests: not finished in 150 s. Run only the test file of your change and quote its result.');
  else if (result.status) report('Related tests', result);
}

if (problems.length > 0) {
  process.stderr.write(
    `Changed files fail the fast checks. Fix them, or say why they cannot be fixed.\n\n${problems.join('\n\n')}\n`,
  );
  process.exit(2);
}
