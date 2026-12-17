#!/usr/bin/env node
// Runs a command with the local stack's public settings (WP-026): reads `supabase status -o json` and passes only the
// API URL, the publishable key and the mail catcher URL, as VITE_BACKEND_URL, VITE_BACKEND_PUBLISHABLE_KEY and
// REPS_MAILPIT_URL. No other value of the status output is passed or printed (QG-12: the stack also reports its
// secret keys). Usage: node scripts/with-local-stack.mjs <command> [args...]. Exit code: the command's.
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error('usage: node scripts/with-local-stack.mjs <command> [args...]');
  process.exit(2);
}
let status;
try {
  // The provider CLI from the lockfile (devDependency `supabase`), called directly so no pnpm notice mixes into stdout.
  const out = execFileSync(join(process.cwd(), 'node_modules', '.bin', 'supabase'), ['status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  status = JSON.parse(out.slice(out.indexOf('{')));
} catch {
  console.error('the local stack is not running: start it with `pnpm exec supabase start` (Docker)');
  process.exit(2);
}
const env = {
  ...process.env,
  VITE_BACKEND_URL: status.API_URL,
  VITE_BACKEND_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  REPS_MAILPIT_URL: status.MAILPIT_URL ?? status.INBUCKET_URL,
  REPS_INTEGRATION: '1',
};
const result = spawnSync(command, args, { stdio: 'inherit', env });
process.exit(result.status ?? 1);
