#!/usr/bin/env node
// Explicit operator publication for local development. This command has no hosted database destination.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { decodeSourceSnapshot } from '../docs/research/dashboard/app/src/sourceSnapshot.ts';

const raw = readFileSync('docs/research/dashboard/app/public/data/workspace.json', 'utf8');
const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const snapshot = decodeSourceSnapshot(JSON.parse(raw), head);
const revision = snapshot.revision;
const digest = createHash('sha256').update(raw).digest('hex');
const rows = snapshot.items.map(({ key, sourceId, kind, provenance }) => ({
  stable_key: key,
  source_id: sourceId,
  kind,
  fingerprint: provenance.fingerprint,
}));
const payload = JSON.stringify(rows).replaceAll("'", "''");
const statement = `
  begin;
  set local statement_timeout = '10s';
  set local standard_conforming_strings = on;
  insert into workspace_private.source_revision (source_sha, snapshot_digest, schema_version)
    values ('${revision}', '${digest}', 1) on conflict (source_sha) do nothing;
  do $$ begin
    if not exists (select from workspace_private.source_revision where source_sha = '${revision}' and snapshot_digest = '${digest}') then
      raise exception 'A different snapshot is registered for this revision';
    end if;
  end $$;
  insert into workspace_private.source_registry (source_sha, stable_key, source_id, kind, fingerprint)
    select '${revision}', stable_key, source_id, kind, fingerprint
    from jsonb_to_recordset('${payload}'::jsonb) r(stable_key text, source_id text, kind text, fingerprint text)
    on conflict (source_sha, stable_key) do nothing;
  insert into workspace_private.planning_head (source_sha)
    values ('${revision}')
    on conflict (singleton) do update set source_sha = excluded.source_sha,
      planning_revision = workspace_private.planning_head.planning_revision + 1
    where workspace_private.planning_head.source_sha <> excluded.source_sha;
  commit;
`;
execFileSync(
  'docker',
  [
    '--host=unix:///var/run/docker.sock',
    'exec',
    '-i',
    'supabase_db_ritm',
    'psql',
    '-Xq',
    '-U',
    'supabase_admin',
    '-d',
    'postgres',
    '-v',
    'ON_ERROR_STOP=1',
  ],
  { input: statement, stdio: ['pipe', 'ignore', 'inherit'], timeout: 15_000 },
);
console.log(`Registered ${rows.length} source records for ${revision} in local Supabase.`);
