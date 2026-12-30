#!/usr/bin/env node
// Staging checks for the deploy pipeline (WP-080; ADR-019, FM-12, D-715). Run inside a job of the GitHub environment
// `staging` (or `production`), which supplies the settings named in `docs/flow-06/environments-and-operations.md` §2.
// No value is ever printed: only setting names and outcomes (QG-12, QG-05).
//   settings <build|migrate>  fail closed with the owner action to do when a setting is missing (OA-01, OA-02, OA-03)
//   health                    the backend answers before migrations and S6; a network error or a 5xx answer fails
//                             with "staging paused or unreachable" (FM-12), exit 3, not a test failure
//   api-surface               T-200 (G-102): the hosted `public` functions the signed-in role may run equal the list
//                             in supabase/tests/api_surface.sql, and the anonymous role runs no function and reads,
//                             inserts, updates or deletes no relation (column grants included); every readable relation is classified in supabase/tests/data_paths.json
//                             (journal ones name their T-010 test); prints the inventory. Needs REPS_DB_URL, psql
//   t205 [level]              T-205: the rehearsal from the production migration level; vacuous pass with the
//                             recorded reason while no production project exists (D-715); without the argument the level
//                             comes from env PRODUCTION_MIGRATION_LEVEL
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isMain } from './lib/is-main.mjs';

/** The environment settings each step needs (environments-and-operations.md §2). */
export const SETTINGS = {
  build: [
    { name: 'VITE_BACKEND_URL', kind: 'variable', url: true },
    { name: 'VITE_BACKEND_PUBLISHABLE_KEY', kind: 'variable' },
  ],
  migrate: [
    { name: 'VITE_BACKEND_URL', kind: 'variable', url: true },
    { name: 'REPS_DB_URL', kind: 'secret' },
  ],
};

/** env + step → list of problems (names only, never values). */
export function settingProblems(env, step) {
  const wanted = SETTINGS[step];
  if (!wanted) return [`unknown step "${step}" (build or migrate)`];
  const problems = [];
  for (const { name, kind, url } of wanted) {
    const value = (env[name] ?? '').trim();
    if (!value) problems.push(`${kind} ${name} is not set in this GitHub environment`);
    else if (url && !/^https:\/\/[^\s/]+/.test(value)) problems.push(`${kind} ${name} is not an https URL`);
  }
  return problems;
}

/** A fetch outcome → { ok, message }. Any HTTP answer below 500 means the project answers. */
export function classifyHealth(outcome) {
  if (outcome.error) return { ok: false, message: `staging paused or unreachable: ${outcome.error} (FM-12)` };
  if (outcome.status >= 500)
    return { ok: false, message: `staging paused or unreachable: HTTP ${outcome.status} (FM-12)` };
  return { ok: true, message: `backend answers (HTTP ${outcome.status})` };
}

/** T-205 outcome for a production migration level (a migration version, or empty when no production exists). */
export function t205(productionLevel) {
  if (!productionLevel)
    return {
      pass: true,
      message:
        'T-205 vacuous pass: no production project exists yet, so there is no production level to rehearse from (D-715)',
    };
  return {
    pass: false,
    message: `T-205 not built: rehearsal from production level ${productionLevel} needs WP-090 (G-104)`,
  };
}

/** The exposed function signatures listed in supabase/tests/api_surface.sql (without the `public.` prefix). */
export function listedFunctions(sqlText) {
  return [...sqlText.matchAll(/\('public\.([a-z_]+\([^)]*\))'\)/g)].map((m) => m[1]).sort();
}

/**
 * One hosted row: `kind|name|anon|authenticated|anonWrite` (kind `function` or a relkind; flags `t`/`f`). For a relation
 * `anon` and `authenticated` mean select on the table or any column; `anonWrite` means the anonymous role may insert,
 * update (table or any column) or delete (Task 810). Functions carry `f` there.
 */
const HOSTED_QUERY = `
select 'function', p.oid::regprocedure::text,
  has_function_privilege('anon', p.oid, 'execute'), has_function_privilege('authenticated', p.oid, 'execute'), false
from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
union all
select c.relkind::text, c.relname,
  has_any_column_privilege('anon', c.oid, 'select'), has_any_column_privilege('authenticated', c.oid, 'select'),
  has_any_column_privilege('anon', c.oid, 'insert') or has_any_column_privilege('anon', c.oid, 'update')
    or has_table_privilege('anon', c.oid, 'delete')
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'f', 'p')
order by 1, 2`;

export function parseHosted(text) {
  return text
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => {
      const [kind, name, anon, authenticated, anonWrite] = line.split('|');
      return {
        kind,
        name,
        anon: anon === 't',
        authenticated: authenticated === 't',
        anonWrite: anonWrite === undefined ? undefined : anonWrite === 't',
      };
    });
}

// The published-only views a signed-out visitor may read (ADR-009 revision 2026-12-30); writes stay refused.
const PUBLIC_VIEWS = new Set(['discovery_published_posts']);

/**
 * Listed signatures + hosted rows (+ the data-path classification) → { problems, readable } (T-200; names only).
 * @param {string[]} listed
 * @param {{ kind: string, name: string, anon: boolean, authenticated: boolean, anonWrite?: boolean }[]} hosted
 * @param {{ journal: Record<string, string>, other: string[] } | null} [paths]
 */
export function compareSurface(listed, hosted, paths = null) {
  const problems = [];
  const fns = hosted.filter((r) => r.kind === 'function');
  const runnable = new Set(fns.filter((r) => r.authenticated).map((r) => r.name));
  for (const sig of listed) if (!runnable.has(sig)) problems.push(`listed function not runnable on the host: ${sig}`);
  for (const sig of runnable)
    if (!listed.includes(sig)) problems.push(`unlisted function runnable on the host: ${sig}`);
  for (const r of hosted) {
    if (r.anon && !(r.kind === 'v' && PUBLIC_VIEWS.has(r.name)))
      problems.push(`anonymous role can ${r.kind === 'function' ? 'run' : 'read'} ${r.name}`);
    if (r.anonWrite) problems.push(`anonymous role can write ${r.name}`);
  }
  const readable = hosted.filter((r) => r.kind !== 'function' && r.authenticated).map((r) => r.name);
  if (paths) {
    const known = new Set([...Object.keys(paths.journal), ...paths.other]);
    for (const name of readable)
      if (!known.has(name))
        problems.push(`readable relation not classified in supabase/tests/data_paths.json: ${name}`);
  }
  return { problems, readable };
}

async function health(env) {
  const base = env.VITE_BACKEND_URL.replace(/\/+$/, '');
  try {
    // The REST root the client SDK itself calls (`rest/v1`), with the public key in the `apikey` header as the SDK
    // sends it; the answer body is not read.
    const res = await fetch(`${base}/rest/v1/`, {
      headers: { apikey: env.VITE_BACKEND_PUBLISHABLE_KEY ?? '' },
      signal: AbortSignal.timeout(20_000),
    });
    return classifyHealth({ status: res.status });
  } catch (error) {
    return classifyHealth({ error: error.name === 'TimeoutError' ? 'no answer in 20 s' : 'network error' });
  }
}

async function main() {
  const [command, arg] = process.argv.slice(2);
  const env = process.env;
  if (command === 'settings') {
    const problems = settingProblems(env, arg);
    if (problems.length) {
      for (const p of problems) console.error(`::error::${p}`);
      console.error(
        'environment not configured: create the GitHub environment (OA-03) and store its settings (OA-02) after the provider project exists (OA-01); names in docs/flow-06/environments-and-operations.md §2',
      );
      process.exit(2);
    }
    console.log(`settings for ${arg}: ${SETTINGS[arg].map((s) => s.name).join(', ')} present`);
    return;
  }
  if (command === 'health') {
    const problems = settingProblems(env, 'build').filter((p) => p.includes('VITE_BACKEND_URL'));
    if (problems.length) {
      console.error(`::error::${problems.join('; ')}`);
      process.exit(2);
    }
    const result = await health(env);
    if (!result.ok) {
      console.error(`::error::${result.message}; resume the staging project (OD-1 staging plan, FM-12)`);
      process.exit(3);
    }
    console.log(result.message);
    return;
  }
  if (command === 'api-surface') {
    if (!(env.REPS_DB_URL ?? '').trim()) {
      console.error('::error::secret REPS_DB_URL is not set in this GitHub environment');
      process.exit(2);
    }
    const listed = listedFunctions(readFileSync('supabase/tests/api_surface.sql', 'utf8'));
    const out = execFileSync('psql', [env.REPS_DB_URL, '-At', '-F', '|', '-v', 'ON_ERROR_STOP=1', '-c', HOSTED_QUERY], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const paths = JSON.parse(readFileSync('supabase/tests/data_paths.json', 'utf8'));
    const { problems, readable } = compareSurface(listed, parseHosted(out), paths);
    if (problems.length) {
      for (const p of problems) console.error(`::error::T-200 ${p}`);
      process.exit(1);
    }
    console.log(
      `T-200: ${listed.length} listed functions equal the hosted ones; the anonymous role runs, reads and writes nothing`,
    );
    console.log(`T-200 readable relations (signed-in, row-level security decides): ${readable.join(', ')}`);
    return;
  }
  if (command === 't205') {
    const result = t205((arg ?? env.PRODUCTION_MIGRATION_LEVEL ?? '').trim());
    (result.pass ? console.log : console.error)(result.message);
    if (!result.pass) process.exit(1);
    return;
  }
  console.error(
    'usage: node scripts/staging-checks.mjs settings <build|migrate> | health | api-surface | t205 [production level]',
  );
  process.exit(2);
}

if (isMain(import.meta.url)) await main();
