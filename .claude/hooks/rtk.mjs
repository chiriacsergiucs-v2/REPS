// PreToolUse hook for Bash: hands a few chatty read-only commands to RTK (https://github.com/rtk-ai/rtk),
// which shortens their output. Does nothing when `rtk` is not installed (`cloud-bootstrap.sh` installs it).
// Left alone on purpose: lint, format, type-check and build (RTK swaps the repository's own script for
// another command), diffs and file reads (exact text matters), and anything piped, redirected or captured.
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const CHATTY =
  /^(git (status|log)|ls|tree|find|docker (ps|images)|(pnpm|npm) (install|i|ci)|(pnpm exec |npx )vitest)(\s|$)/;

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let command = '';
try {
  command = String(JSON.parse(raw).tool_input?.command ?? '').trim();
} catch {
  process.exit(0);
}

const parts = command.split('&&').map((part) => part.trim());
const plain = !/[|<>`\n;]|\$\(|(^|[^&])&([^&]|$)/.test(command);
if (!plain || !parts.every((part) => CHATTY.test(part) || /^cd\s/.test(part))) process.exit(0);
// `find -exec` and `-delete` act on files: not a listing.
if (/\s-(exec|execdir|ok|delete|fprint)/.test(command)) process.exit(0);

const result = spawnSync('rtk', ['hook', 'claude'], {
  input: raw,
  encoding: 'utf8',
  env: { ...process.env, RTK_TELEMETRY_DISABLED: '1' },
});
if (result.status === 0) process.stdout.write(result.stdout);
