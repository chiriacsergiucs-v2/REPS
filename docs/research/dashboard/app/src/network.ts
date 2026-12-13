// The dashboard's one network door (D-WS-59, WS-AC-04-05): every request and the backend SDK live here, enforced by
// ESLint and tests/architecture/dashboard-network.test.ts, as EN-5 does for src/platform/backend.
import type { SupabaseClient } from '@supabase/supabase-js';

export type BackendClient = SupabaseClient;

/** A published dataset next to the app (same origin, under the build's base path). */
export async function getDataset(file: string): Promise<unknown> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!res.ok) throw new Error(`${file} ${res.status}`);
  return res.json() as Promise<unknown>;
}

/** The planning backend client; the caller validates the origin first. Responses are never cached. */
export async function createBackendClient(href: string, publicKey: string): Promise<BackendClient> {
  const { createClient } = await import('@supabase/supabase-js');
  return createClient(href, publicKey, {
    auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}
