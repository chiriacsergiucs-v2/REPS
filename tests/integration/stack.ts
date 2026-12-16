// Accounts on the local stack for the two-connection integration tests (T-023, T-228; G-034, G-055). Each account is
// its own SDK client with its own in-memory session, so two accounts (or two calls of one account) run side by side.
// The accounts are synthetic (FX-01): created by the auth API's email sign-up, which the local stack answers with a
// session at once (supabase/config.toml: email confirmations off), so no code email is spent (the stack sends two an
// hour, tests/integration/sign-in.test.ts). Only the stack's public URL and publishable key are used
// (scripts/with-local-stack.mjs, QG-12); every write goes through the same SQL functions the app calls (ADR-009).
import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { HEALTH_CONSENT_VERSION } from '../../apps/web/src/domains/identity/model/consent.ts';

const API = process.env.VITE_BACKEND_URL ?? '';
const KEY = process.env.VITE_BACKEND_PUBLISHABLE_KEY ?? '';

/** The stack settings are present (run under `pnpm test:integration`). */
export function stackConfigured(): boolean {
  return API !== '' && KEY !== '';
}

export type Account = { id: string; email: string; db: SupabaseClient };

/** A new synthetic account, signed in on its own client. */
export async function newAccount(prefix: string, password = `T-${randomUUID()}`): Promise<Account> {
  const db = createClient(API, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const email = `${prefix}-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}@example.test`;
  const { data, error } = await db.auth.signUp({ email, password });
  if (error || !data.session || !data.user) throw new Error(`sign-up refused (${error?.code ?? 'no session'})`);
  return { id: data.user.id, email, db };
}

/** C-ID-07: the account gives health consent, as a new account does before its first journal write (WP-065). */
export async function giveConsent(account: Account): Promise<void> {
  const given = await call(account, 'identity_give_health_consent', {
    p_operation_id: randomUUID(),
    p_text_version: HEALTH_CONSENT_VERSION,
  });
  if (!given.ok) throw new Error(`consent refused (${given.error.kind})`);
}

/** The JSON answer of one SQL function call ({ ok, value } or { ok: false, error }); a raised error fails the test. */
export async function call(account: Account, fn: string, args: Record<string, unknown>): Promise<Answer> {
  const { data, error } = await account.db.rpc(fn, args);
  if (error) throw new Error(`${fn} raised ${error.code}`);
  return data as Answer;
}

export type Answer = { ok: true; value: Record<string, unknown> } | { ok: false; error: { kind: string } };

/** Rows of a table or view the account may read (row-level security decides). */
export async function rows<Row>(account: Account, table: string, columns: string, filter: Record<string, string>) {
  let request = account.db.from(table).select(columns);
  for (const [column, value] of Object.entries(filter)) request = request.eq(column, value);
  const { data, error } = await request;
  if (error) throw new Error(`${table} read raised ${error.code}`);
  return data as Row[];
}

/** A one-exercise session the account confirms (FX-04), with the exercise created first. */
export async function exercise(account: Account, name: string): Promise<string> {
  const created = await call(account, 'strength_create_exercise', { p_operation_id: randomUUID(), p_name: name });
  if (!created.ok) throw new Error(`exercise refused (${created.error.kind})`);
  return (created.value.exercise as { id: string }).id;
}

export function sessionPayload(exerciseId: string, sessionDate: string, setCount: number) {
  return {
    id: randomUUID(),
    sessionDate,
    entryZone: 'Europe/Bucharest',
    sets: Array.from({ length: setCount }, (_, i) => ({
      id: randomUUID(),
      exerciseId,
      position: i + 1,
      loadValue: '30',
      loadUnit: 'kg',
      reps: 8,
    })),
  };
}
