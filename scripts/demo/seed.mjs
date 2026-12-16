#!/usr/bin/env node
// Writes the demo accounts and their data (supabase/demo/seed.sql) into the LOCAL stack's database, for the /user and
// /trainer routes. Local only: it talks to the database container of `pnpm exec supabase start`, never a hosted
// database. Idempotent; run it again to refresh the dates. Usage: pnpm demo:seed
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const project = /^project_id = "(.*)"$/m.exec(readFileSync('supabase/config.toml', 'utf8'))?.[1];
if (!project) {
  console.error('project_id not found in supabase/config.toml');
  process.exit(2);
}
const result = spawnSync(
  'docker',
  [
    'exec',
    '-i',
    `supabase_db_${project}`,
    'psql',
    '-U',
    'postgres',
    '-d',
    'postgres',
    '-X',
    '-v',
    'ON_ERROR_STOP=1',
    '-q',
  ],
  { input: readFileSync('supabase/demo/seed.sql'), stdio: ['pipe', 'inherit', 'inherit'] },
);
if (result.status !== 0) {
  console.error('demo seed failed: is the local stack running? (pnpm exec supabase start)');
  process.exit(result.status ?? 1);
}
console.log('demo seed applied: atlet@demo.ritm.test and antrenor@demo.ritm.test (local stack)');
