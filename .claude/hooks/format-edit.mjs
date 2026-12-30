// PostToolUse hook for Edit and Write: formats the edited file with the repository's own Prettier,
// so `pnpm format:check` does not fail later. Skips silently when dependencies are not installed,
// the file is outside the project or Prettier ignores it. Never blocks: always exits 0.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let file = '';
try {
  file = JSON.parse(raw).tool_input?.file_path ?? '';
} catch {
  process.exit(0);
}

const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
const prettier = path.join(root, 'node_modules/.bin/prettier');
const inside = file && !path.relative(root, path.resolve(root, file)).startsWith('..');

if (inside && existsSync(file) && existsSync(prettier)) {
  spawnSync(prettier, ['--write', '--ignore-unknown', '--log-level', 'silent', file], {
    cwd: root,
  });
}
