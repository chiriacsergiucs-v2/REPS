// PostToolUse hook for Edit and Write: formats the edited file with the repository's own Biome or
// Prettier, so the format check does not fail later. Skips silently when dependencies are not
// installed, the file is outside the project or the formatter ignores it. Always exits 0.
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
const relative = file && path.relative(root, path.resolve(root, file));
const outside = !relative || relative.startsWith('..') || path.isAbsolute(relative);
if (outside || !existsSync(path.join(root, relative))) process.exit(0);

const bin = (name) => path.join(root, 'node_modules/.bin', name);
// `./` keeps a file whose name starts with a dash from being read as an option.
const target = `./${relative}`;
if (existsSync(bin('biome'))) {
  const flags = ['--write', '--files-ignore-unknown=true', '--no-errors-on-unmatched'];
  spawnSync(bin('biome'), ['format', ...flags, target], { cwd: root });
} else if (existsSync(bin('prettier'))) {
  const flags = ['--write', '--ignore-unknown', '--log-level', 'silent'];
  spawnSync(bin('prettier'), [...flags, target], { cwd: root });
}
