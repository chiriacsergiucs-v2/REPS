// PreToolUse hook for Bash, Edit and Write: refuses (exit 2) the few actions that are hard to undo.
//   - recursive forced deletes, unless every target is git-ignored output or under /tmp
//   - force pushes; `--force-with-lease` passes, except to main or master
//   - writes to environment files (examples and tracked public ones pass) and inside `.git/`
//   - edits to a migration that is already on the default branch
// A reminder, not a sandbox: a command built to hide its intent gets through.
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let event = {};
try {
  event = JSON.parse(raw);
} catch {
  process.exit(0);
}
const input = event.tool_input ?? {};
const cwd = event.cwd ?? process.cwd();
const root = process.env.CLAUDE_PROJECT_DIR ?? cwd;

const git = (dir, ...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
const refuse = (reason) => {
  process.stderr.write(`Blocked by .claude/hooks/guard.mjs: ${reason}\n`);
  process.exit(2);
};

const isEnvFile = (file) => {
  const name = path.basename(file);
  if (!/^\.env(\..+)?$/.test(name) || /\.(example|sample|template)$/.test(name)) return false;
  if (name === '.env') return true;
  const tracked = git(root, 'ls-files', '--error-unmatch', '--', path.resolve(cwd, file));
  return tracked.status !== 0;
};

const isAppliedMigration = (file) => {
  const relative = path.relative(root, path.resolve(cwd, file)).split(path.sep).join('/');
  if (!/(^|\/)(migrations|drizzle)\/.*\.sql$/.test(relative)) return false;
  return ['origin/HEAD', 'origin/main', 'origin/master'].some(
    (ref) => git(root, 'cat-file', '-e', `${ref}:${relative}`).status === 0,
  );
};

const checkWrite = (file) => {
  if (isEnvFile(file)) refuse(`${file} holds secrets. Ask the user to change it.`);
  if (/(^|\/)\.git\//.test(file)) refuse('files inside .git/ are changed only through git.');
  if (isAppliedMigration(file)) {
    refuse(`${file} is already on the default branch. Add a new migration instead.`);
  }
};

// Splits a command into words per simple command. Heredoc bodies and comments are dropped; quotes
// are removed, but a quoted separator does not split.
const simpleCommands = (command) => {
  const code = command.replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\n|$)/g, '$3');
  const commands = [[]];
  const token = /\\\n|#[^\n]*|(?:'[^']*'|"(?:\\.|[^"\\])*"|\\.|[^\s;&|()<>'"\\])+|>>?|&&|\|\||[;&|()\n<]/g;
  for (const [text] of code.matchAll(token)) {
    if (text === '\\\n' || text.startsWith('#')) continue;
    if (text === '(' || text === ')') commands.push([text], []);
    else if (/^(&&|\|\||[;&|()\n])$/.test(text)) commands.push([]);
    else commands.at(-1).push(text.replace(/'([^']*)'|"((?:\\.|[^"\\])*)"/g, '$1$2'));
  }
  return commands.filter((words) => words.length > 0);
};

const isDisposable = (target, dir) => {
  if (/[$`~*?{]/.test(target.replace(/\/\*$/, ''))) return false;
  const full = path.resolve(dir, target.replace(/\/\*$/, ''));
  const holdsRepository = !path.relative(full, root).startsWith('..');
  if (holdsRepository) return false;
  if (path.relative(root, full).startsWith('..')) return full.startsWith('/tmp/');
  return git(root, 'check-ignore', '-q', '--', full).status === 0 && !isEnvFile(full);
};

const checkCommand = (command) => {
  let dir = cwd;
  const outer = [];
  const write = (file) => {
    if (/\{/.test(file) && /\.env|\.git|migrations|drizzle/.test(file)) {
      refuse(`${file}: write protected paths without braces, so they can be checked.`);
    }
    checkWrite(path.resolve(dir, file));
  };
  for (let words of simpleCommands(command)) {
    // A `cd` inside parentheses ends with them.
    if (words[0] === '(') outer.push(dir);
    if (words[0] === ')') dir = outer.pop() ?? dir;

    words.forEach((word, i) => {
      if ((word === '>' || word === '>>') && words[i + 1]) write(words[i + 1]);
    });

    const redirection = (i) => /^>>?$/.test(words[i] ?? '');
    words = words.filter(
      (word, i) => !redirection(i) && !redirection(i - 1) && !(/^\d$/.test(word) && redirection(i + 1)),
    );

    const prefix = /^(\w+=.*|sudo|command|env|time|do|then|else|exec|!|\{)$/;
    while (words.length > 0 && prefix.test(words[0])) words = words.slice(1);
    // xargs runs the command behind its options, with targets this hook cannot see.
    const isXargs = words[0] === 'xargs';
    if (isXargs) {
      const at = words.findIndex((word) => /(^|\/)(rm|git|tee|sed)$/.test(word));
      words = at > 0 ? words.slice(at) : [];
    }
    const [program = '', ...args] = words;
    const name = path.basename(program.replace(/^\\/, ''));
    if (name === 'cd' && args[0]) dir = path.resolve(dir, args[0]);
    if (name === 'tee' || (name === 'sed' && args.some((arg) => /^(-\w*i|--in-place)/.test(arg)))) {
      args.filter((arg) => !arg.startsWith('-')).forEach(write);
    }

    if (name === 'rm') {
      const end = args.indexOf('--');
      const flags = args.filter((arg, i) => arg.startsWith('-') && (end < 0 || i < end));
      const has = (short, long) => flags.some((flag) => flag === long || new RegExp(`^-[a-zA-Z]*${short}`).test(flag));
      const targets = args.filter((arg) => !flags.includes(arg) && arg !== '--');
      if (has('[rR]', '--recursive') && has('f', '--force')) {
        const kept = targets.filter((target) => !isDisposable(target, dir));
        if (isXargs || kept.length > 0 || targets.length === 0) {
          refuse(
            `rm -rf ${targets.join(' ')}: only git-ignored output and /tmp may be deleted this way. ` +
              'Use git rm, or ask the user.',
          );
        }
      }
    }

    if (name === 'git') {
      const push = args.indexOf('push');
      const isPush = push >= 0 && args.slice(0, push).every((arg, i) => /^-/.test(arg) || /^-[cC]$/.test(args[i - 1]));
      if (!isPush) continue;
      const rest = args.slice(push + 1);
      const refs = rest.filter((arg) => !arg.startsWith('-')).slice(1);
      const has = (...flags) => rest.some((arg) => flags.includes(arg.split('=')[0]));
      if (
        rest.some((arg) => /^--(force|m\w*|pru\w*)$/.test(arg)) ||
        rest.some((arg) => /^-[a-zA-Z]*f/.test(arg)) ||
        refs.some((ref) => ref.startsWith('+'))
      ) {
        refuse('force push. Merge the remote branch instead, or use --force-with-lease on your own branch.');
      }
      const lease = has('--force-with-lease');
      const deletes = rest.some((arg) => /^(-[a-zA-Z]*d|--de)/.test(arg));
      const branch = git(dir, 'branch', '--show-current').stdout?.trim() ?? '';
      const isDefault = (ref) => {
        const name = ref
          .split(':')
          .at(-1)
          .replace(/^refs\/heads\//, '');
        return /^(main|master)$/.test(name === 'HEAD' ? branch : name);
      };
      const rewritten = refs.filter((ref) => lease || deletes || ref.startsWith(':'));
      if (
        rewritten.some(isDefault) ||
        (lease && (has('--all', '--branches') || (refs.length === 0 && isDefault('HEAD'))))
      ) {
        refuse('the default branch is never force-pushed or deleted.');
      }
    }
  }
};

if (event.tool_name === 'Bash') checkCommand(String(input.command ?? ''));
else if (input.file_path) checkWrite(String(input.file_path));
