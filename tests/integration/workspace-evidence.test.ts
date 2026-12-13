import { execFileSync } from 'node:child_process';
import { expect, test } from 'vitest';
import type { SourceSnapshot } from '../../docs/research/dashboard/app/src/sourceSnapshot.ts';
import {
  indexWorkspace,
  workspaceSelection,
  type WorkspaceEvidence,
} from '../../docs/research/dashboard/app/src/workspaceList.ts';
import { newAccount, stackConfigured, type Account } from './stack.ts';

const revision = 'a'.repeat(40);
const path = 'docs/source.md';
const key = 'proposal:PF-001';
const snapshot: SourceSnapshot = {
  schemaVersion: 1,
  revision,
  items: [
    {
      key,
      sourceId: 'PF-001',
      kind: 'proposal',
      title: 'Synthetic planning item',
      raw: { id: 'PF-001' },
      provenance: { sourceId: 'PF-001', revision, paths: [path], fingerprint: 'b'.repeat(64) },
      verificationFlags: 0,
      relationships: [],
    },
  ],
  queue: [],
};

const fn = 'workspace_test_get_evidence';
const fixtureTime = Date.UTC(2026, 11, 13);
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function sql(statement: string) {
  // The integration fixture can operate only in the repository's local Docker stack.
  execFileSync(
    'docker',
    [
      '--host=unix:///var/run/docker.sock',
      'exec',
      '-i',
      'supabase_db_ritm',
      'psql',
      '-X',
      '-q',
      '-U',
      'supabase_admin',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { input: `set statement_timeout = '5s';\n${statement}`, stdio: ['pipe', 'pipe', 'pipe'], timeout: 10_000 },
  );
}

function installFixture(ownerId: string) {
  sql(`
    begin;
    lock table workspace_private.owner_binding in share row exclusive mode;
    do $$ begin
      if exists (select from workspace_private.owner_binding) then
        raise exception 'WS evidence fixture requires an unbound local stack';
      end if;
    end $$;
    insert into workspace_private.owner_binding (subject) values ('${ownerId}');

    create table workspace_private.workspace_test_evidence (
      source_sha text primary key,
      payload jsonb not null
    );
    alter table workspace_private.workspace_test_evidence enable row level security;
    revoke all on workspace_private.workspace_test_evidence from public, anon, authenticated, service_role;
    grant select on workspace_private.workspace_test_evidence to workspace_executor;
    create policy workspace_test_executor_read on workspace_private.workspace_test_evidence
      for select to workspace_executor using (true);
    insert into workspace_private.workspace_test_evidence values (
      '${revision}',
      '{"revision":"${revision}","asOf":${fixtureTime},"items":{
        "${key}":{"needsApproval":true,"priority":"high","updatedAt":${fixtureTime},"readiness":{"decisionsResolved":false}}
      }}'
    );

    create function public.${fn}(p_revision text)
    returns jsonb language plpgsql security definer set search_path = ''
    as $$
    begin
      perform workspace_private.require_owner();
      return (
        select payload from workspace_private.workspace_test_evidence where source_sha = p_revision
      );
    end;
    $$;
    alter function public.${fn}(text) owner to workspace_executor;
    revoke all on function public.${fn}(text) from public, anon, authenticated, service_role;
    grant execute on function public.${fn}(text) to authenticated;
    notify pgrst, 'reload schema';
    commit;
  `);
}

async function tokenFor(account: Account): Promise<string> {
  const { data } = await account.db.auth.getSession();
  if (!data.session) throw new Error('Synthetic account has no session');
  return data.session.access_token;
}

// This test-only RPC is never part of a migration. It exercises the real authorization
// guard over PostgREST while the production planning read contract is still proposed.
test('WS-T-02 WS-T-SEC-01 Workspace evidence is returned only to the current bound owner', async () => {
  expect(stackConfigured()).toBe(true);
  const api = new URL(process.env.VITE_BACKEND_URL ?? '');
  expect(['localhost', '127.0.0.1']).toContain(api.hostname);
  expect(api.protocol).toBe('http:');
  expect(api.port).toBe('54321');

  const [owner, other] = await Promise.all([newAccount('ws-evidence-owner'), newAccount('ws-evidence-other')]);
  const accountIds = [owner.id, other.id];
  expect(accountIds.every((id) => uuidPattern.test(id))).toBe(true);
  let installed = false;
  try {
    installFixture(owner.id);
    installed = true;
    const ownerToken = await tokenFor(owner);
    const otherToken = await tokenFor(other);
    async function readEvidence(token?: string, sourceRevision = revision) {
      const headers = new Headers({
        apikey: process.env.VITE_BACKEND_PUBLISHABLE_KEY ?? '',
        'Content-Type': 'application/json',
      });
      if (token) headers.set('Authorization', `Bearer ${token}`);
      return fetch(new URL(`/rest/v1/rpc/${fn}`, api), {
        method: 'POST',
        headers,
        body: JSON.stringify({ p_revision: sourceRevision }),
        cache: 'no-store',
      });
    }

    // Wait for PostgREST to observe the test function before asserting authorization.
    let response: Response | undefined;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      response = await readEvidence(ownerToken);
      if (response.status !== 404) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    expect(response?.status).toBe(200);
    if (!response) throw new Error('Missing evidence response');
    const payload = (await response.json()) as Omit<WorkspaceEvidence, 'items'> & {
      items: Record<string, WorkspaceEvidence['items'] extends ReadonlyMap<string, infer Value> ? Value : never>;
    };
    expect(payload).toEqual({
      revision,
      asOf: fixtureTime,
      items: {
        [key]: {
          needsApproval: true,
          priority: 'high',
          updatedAt: fixtureTime,
          readiness: { decisionsResolved: false },
        },
      },
    });
    const authorized = indexWorkspace(snapshot, { ...payload, items: new Map(Object.entries(payload.items)) });
    for (const filter of ['approval=required', 'priority=high', 'activity=recent', 'readiness=blocked']) {
      const selection = workspaceSelection(authorized, new URLSearchParams(filter), 'en');
      expect(selection.rows.map((row) => row.item.key)).toEqual([key]);
      expect(selection.missingEvidence).toEqual([]);
    }

    const direct = await fetch(new URL('/rest/v1/workspace_test_evidence?select=source_sha', api), {
      headers: {
        apikey: process.env.VITE_BACKEND_PUBLISHABLE_KEY ?? '',
        Authorization: `Bearer ${ownerToken}`,
        'Accept-Profile': 'workspace_private',
      },
    });
    expect(direct.status).toBe(406);
    expect(await direct.json()).toMatchObject({ code: 'PGRST106' });

    const stale = await readEvidence(ownerToken, 'c'.repeat(40));
    expect(stale.status).toBe(200);
    expect(await stale.json()).toBeNull();

    const anonymous = await readEvidence();
    expect(anonymous.status).toBe(401);
    expect(await anonymous.json()).toMatchObject({ code: '42501' });
    const unrelated = await readEvidence(otherToken);
    expect(unrelated.status).toBe(403);
    expect(await unrelated.json()).toMatchObject({ code: '42501' });

    sql(`update workspace_private.owner_binding set revoked_at = now() where subject = '${owner.id}';`);
    const revoked = await readEvidence(ownerToken);
    expect(revoked.status).toBe(403);
    expect(await revoked.json()).toMatchObject({ code: '42501' });
    sql(`delete from workspace_private.owner_binding where subject = '${owner.id}';`);
    const unbound = await readEvidence(ownerToken);
    expect(unbound.status).toBe(403);
    expect(await unbound.json()).toMatchObject({ code: '42501' });

    const fallback = workspaceSelection(indexWorkspace(snapshot), new URLSearchParams('priority=high'), 'en');
    expect(fallback.rows).toEqual([]);
    expect(fallback.missingEvidence).toEqual([{ dimension: 'priority', partial: false }]);
  } finally {
    if (installed) {
      sql(`
        begin;
        drop function public.${fn}(text);
        drop table workspace_private.workspace_test_evidence;
        delete from workspace_private.owner_binding where subject = '${owner.id}';
        notify pgrst, 'reload schema';
        commit;
      `);
    }
    sql(`delete from auth.users where id in ('${owner.id}', '${other.id}');`);
  }
}, 30_000);
