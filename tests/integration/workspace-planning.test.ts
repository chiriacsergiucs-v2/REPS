import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from 'vitest';
import { newAccount, stackConfigured } from './stack.ts';

const sha = 'd'.repeat(40);
const first = 'decision:PA-001';
const second = 'decision:PA-002';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function sql(statement: string): string {
  return execFileSync(
    'docker',
    [
      '--host=unix:///var/run/docker.sock',
      'exec',
      '-i',
      'supabase_db_ritm',
      'psql',
      '-XAtq',
      '-U',
      'supabase_admin',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    {
      input: `set statement_timeout = '5s';\n${statement}`,
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 10_000,
    },
  ).trim();
}

test('DP-01 owner-only planning, synchronized revisions, idempotency and legacy import', async () => {
  expect(stackConfigured()).toBe(true);
  const api = new URL(process.env.VITE_BACKEND_URL ?? '');
  expect(['localhost', '127.0.0.1']).toContain(api.hostname);
  expect(api.protocol).toBe('http:');
  expect(api.port).toBe('54321');
  const password = `T-${randomUUID()}`;
  const [owner, other] = await Promise.all([newAccount('dp01-owner', password), newAccount('dp01-other')]);
  expect([owner.id, other.id].every((id) => uuid.test(id))).toBe(true);
  let installed = false;
  try {
    sql(`
      begin;
      lock table workspace_private.owner_binding, workspace_private.planning_head in share row exclusive mode;
      do $$ begin
        if exists (select from workspace_private.owner_binding) or exists (select from workspace_private.planning_head) then
          raise exception 'DP-01 fixture requires an unbound local stack without an active source';
        end if;
      end $$;
      insert into workspace_private.owner_binding (subject) values ('${owner.id}');
      insert into workspace_private.source_revision (source_sha, snapshot_digest, schema_version)
        values ('${sha}', repeat('a',64), 1);
      insert into workspace_private.source_registry values
        ('${sha}', '${first}', 'PA-001', 'decision', repeat('b', 64)),
        ('${sha}', '${second}', 'PA-002', 'decision', repeat('c', 64)),
        ('${sha}', 'proposal:PF-001', 'PF-001', 'proposal', repeat('e', 64));
      insert into workspace_private.planning_head (source_sha) values ('${sha}');
      commit;
    `);
    installed = true;
    const common = { p_version: 1, p_source_sha: sha };
    const get = { ...common, p_keys: [first, second] };
    const change = {
      ...common,
      p_operation_id: randomUUID(),
      p_key: first,
      p_expected_revision: 0,
      p_patch: { priority: 'high', outcome: 'discuss', rationale: 'Synthetic rationale' },
    };
    const original =
      '{ "v":1, "decisions": { "PA-002":{"d":"defer"}, "order:1":{"d":"approve"}, "PF-001":{"d":"reject"} } }';
    const preview = { ...common, p_original: original };

    const anonymousKey = process.env.VITE_BACKEND_PUBLISHABLE_KEY ?? '';
    async function anonymous(rpc: string, args: Record<string, unknown>) {
      return fetch(new URL(`/rest/v1/rpc/${rpc}`, api), {
        method: 'POST',
        headers: { apikey: anonymousKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(args),
      });
    }
    const operations = [
      ['workspace_get_planning', get],
      ['workspace_mutate_planning', change],
      ['workspace_preview_legacy', preview],
      ['workspace_import_legacy', { ...preview, p_operation_id: randomUUID(), p_confirmation: 'e'.repeat(64) }],
    ] as const;
    for (const [rpc, args] of operations) {
      expect((await anonymous(rpc, args)).status).toBe(401);
      const denied = await other.db.rpc(rpc, args);
      expect(denied.error?.code).toBe('42501');
      expect(denied.data).toBeNull();
    }
    const initial = await owner.db.rpc('workspace_get_planning', get);
    expect(initial.error).toBeNull();
    expect(initial.data).toMatchObject({ planningRevision: 0, items: [] });

    const [saved, retried] = await Promise.all([
      owner.db.rpc('workspace_mutate_planning', change),
      owner.db.rpc('workspace_mutate_planning', change),
    ]);
    expect(saved.error).toBeNull();
    expect(retried.error).toBeNull();
    expect(saved.data).toEqual(retried.data);
    expect(saved.data).toMatchObject({ planningRevision: 1, item: { key: first, revision: 1, priority: 'high' } });
    expect(sql('select count(*) from workspace_private.planning_history')).toBe('1');
    const changed = await owner.db.rpc('workspace_mutate_planning', { ...change, p_patch: { priority: 'low' } });
    expect(changed.error?.message).toBe('operation_conflict');
    const stale = await owner.db.rpc('workspace_mutate_planning', { ...change, p_operation_id: randomUUID() });
    expect(stale.error?.message).toBe('stale_revision');

    const secondSession = createClient(api.href, anonymousKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    expect((await secondSession.auth.signInWithPassword({ email: owner.email, password })).error).toBeNull();
    const current = await secondSession.rpc('workspace_get_planning', get);
    expect(current.error).toBeNull();
    expect(current.data).toMatchObject({ revision: sha, planningRevision: 1, items: [saved.data.item] });
    expect((await owner.db.rpc('workspace_get_planning', { ...get, p_planning_revision: 0 })).error?.message).toBe(
      'stale_revision',
    );

    const session = await owner.db.auth.getSession();
    const bearer = session.data.session?.access_token;
    expect(bearer).toBeTruthy();
    const confirmedRead = await fetch(new URL('/rest/v1/rpc/workspace_get_planning', api), {
      method: 'POST',
      headers: { apikey: anonymousKey, Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(get),
    });
    expect(confirmedRead.status).toBe(200);
    expect(confirmedRead.headers.get('Cache-Control')).toBe('no-store');

    const rollbackOperation = randomUUID();
    sql(`
      begin;
      create function workspace_private.dp01_test_history_failure() returns trigger
      language plpgsql set search_path = '' as $$
      begin
        raise exception 'Synthetic history failure';
      end;
      $$;
      create trigger dp01_test_history_failure before insert on workspace_private.planning_history
      for each row when (new.operation_id = '${rollbackOperation}')
      execute function workspace_private.dp01_test_history_failure();
      commit;
    `);
    try {
      const atomic = await owner.db.rpc('workspace_mutate_planning', {
        ...change,
        p_operation_id: rollbackOperation,
        p_expected_revision: 1,
        p_patch: { priority: 'low' },
      });
      expect(atomic.error?.message).toBe('Synthetic history failure');
      expect(sql('select planning_revision from workspace_private.planning_head')).toBe('1');
      expect(
        sql(`select count(*) from workspace_private.planning_receipt where operation_id = '${rollbackOperation}'`),
      ).toBe('0');
      expect((await owner.db.rpc('workspace_get_planning', get)).data?.items).toEqual([saved.data.item]);
    } finally {
      sql(`
        drop trigger dp01_test_history_failure on workspace_private.planning_history;
        drop function workspace_private.dp01_test_history_failure();
      `);
    }

    const malformed = await owner.db.rpc('workspace_preview_legacy', {
      ...preview,
      p_original: '{"v":1,"decisions":{"PA-002":{"n":"\\u0000"}}}',
    });
    expect(malformed.error?.message).toBe('invalid_export');
    const classified = await owner.db.rpc('workspace_preview_legacy', preview);
    expect(classified.error).toBeNull();
    expect(classified.data?.records).toEqual([
      { legacyKey: 'PA-002', key: second, outcome: 'defer' },
      { legacyKey: 'PF-001', key: 'proposal:PF-001', reason: 'incompatible_kind' },
      { legacyKey: 'order:1', reason: 'unproven_order' },
    ]);
    expect(sql('select count(*) from workspace_private.legacy_import')).toBe('0');
    const confirm = { ...preview, p_operation_id: randomUUID(), p_confirmation: classified.data?.confirmation };
    const wrong = await owner.db.rpc('workspace_import_legacy', { ...confirm, p_confirmation: 'e'.repeat(64) });
    expect(wrong.error?.message).toBe('stale_preview');
    const imported = await owner.db.rpc('workspace_import_legacy', confirm);
    expect(imported.error).toBeNull();
    expect(imported.data).toMatchObject({ planningRevision: 2, imported: 1, quarantined: 2 });
    const resume = await owner.db.rpc('workspace_import_legacy', confirm);
    expect(resume.data).toEqual(imported.data);
    const duplicate = await owner.db.rpc('workspace_import_legacy', { ...confirm, p_operation_id: randomUUID() });
    expect(duplicate.data).toEqual(imported.data);
    expect(sql('select count(*) from workspace_private.planning_history')).toBe('2');
    expect(
      sql(
        `select convert_to(original_export, 'UTF8') = convert_to($export$${original}$export$, 'UTF8') from workspace_private.legacy_import`,
      ),
    ).toBe('t');

    const nextSha = 'f'.repeat(40);
    sql(`
      begin;
      insert into workspace_private.source_revision (source_sha, snapshot_digest, schema_version)
        values ('${nextSha}', repeat('a',64), 1);
      insert into workspace_private.source_registry values
        ('${nextSha}', '${first}', 'PA-001', 'decision', repeat('a', 64));
      update workspace_private.planning_head set source_sha = '${nextSha}', planning_revision = 3 where singleton;
      commit;
    `);
    const changedSource = await owner.db.rpc('workspace_get_planning', { ...get, p_source_sha: nextSha });
    expect(changedSource.error).toBeNull();
    expect(changedSource.data).toMatchObject({ items: [], reconciliationKeys: [first, second] });
    const restoreOldDecision = await owner.db.rpc('workspace_mutate_planning', {
      ...change,
      p_source_sha: nextSha,
      p_expected_revision: 1,
      p_operation_id: randomUUID(),
    });
    expect(restoreOldDecision.error?.message).toBe('stale_source');
    const reconcile = { p_version: 1, p_source_sha: nextSha, p_key: first };
    expect(
      (await other.db.rpc('workspace_reconcile_planning', { ...reconcile, p_operation_id: randomUUID() })).error?.code,
    ).toBe('42501');
    const removed = await owner.db.rpc('workspace_reconcile_planning', {
      ...reconcile,
      p_key: second,
      p_operation_id: randomUUID(),
    });
    expect(removed.error?.message).toBe('invalid_key');
    const rebound = await owner.db.rpc('workspace_reconcile_planning', { ...reconcile, p_operation_id: randomUUID() });
    expect(rebound.error).toBeNull();
    expect(rebound.data).toMatchObject({
      revision: nextSha,
      planningRevision: 4,
      item: { key: first, revision: 4, priority: 'high', rationale: 'Synthetic rationale' },
    });
    const edited = await owner.db.rpc('workspace_mutate_planning', {
      ...change,
      p_source_sha: nextSha,
      p_expected_revision: 4,
      p_operation_id: randomUUID(),
      p_patch: { priority: 'low' },
    });
    expect(edited.data).toMatchObject({ planningRevision: 5, item: { key: first, priority: 'low' } });
    expect(
      sql(`select string_agg(coalesce(priority, '-'), ',' order by item_revision) from workspace_private.planning_item_version
           where stable_key = '${first}'`),
    ).toBe('high,high,low');

    sql(`update workspace_private.owner_binding set revoked_at = clock_timestamp() where subject = '${owner.id}'`);
    for (const [rpc, args] of [
      ...operations,
      ['workspace_reconcile_planning', { ...reconcile, p_operation_id: randomUUID() }] as const,
    ]) {
      expect((await owner.db.rpc(rpc, args)).error?.code).toBe('42501');
    }
    expect(sql('select planning_revision from workspace_private.planning_head')).toBe('5');
  } finally {
    if (installed) {
      sql(`
        begin;
        delete from workspace_private.legacy_import where source_sha = '${sha}';
        delete from workspace_private.planning_history where source_sha in ('${sha}', repeat('f', 40));
        delete from workspace_private.planning_receipt where actor_subject = '${owner.id}';
        delete from workspace_private.planning_item where source_sha in ('${sha}', repeat('f', 40));
        delete from workspace_private.planning_item_version where source_sha in ('${sha}', repeat('f', 40));
        delete from workspace_private.planning_head where source_sha in ('${sha}', repeat('f', 40));
        delete from workspace_private.source_registry where source_sha in ('${sha}', repeat('f', 40));
        delete from workspace_private.source_revision where source_sha in ('${sha}', repeat('f', 40));
        delete from workspace_private.owner_binding where subject = '${owner.id}';
        commit;
      `);
    }
    sql(`delete from auth.users where id in ('${owner.id}', '${other.id}')`);
  }
}, 30_000);
