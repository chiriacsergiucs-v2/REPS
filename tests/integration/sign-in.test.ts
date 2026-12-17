// Sign-in against the local stack (WP-026; test-matrix.md S3, M-mail): the production identity `data/` and the
// backend door run in Node against the local auth API, and the emailed code is read from the stack's mail catcher
// (Mailpit's HTTP API). Runs only with `pnpm test:integration` after `supabase start` (CI S3); the stack's URL and
// publishable key come from `supabase status -o env` (scripts/integration-env.mjs). One code email per run: the local
// stack allows two per hour.
// T-001 (AC-F001-01, BR-047): a new account signs in by code and owns an empty journal.
// T-005 (TH-003): a wrong code and an unknown address give the same answer.
// T-002, T-184: the Node part only (session restored by a new SDK instance from the same device storage, refreshed
// silently; sign-out removes the device session and the server refuses its refresh token). Their browser part on the
// production build is listed as a gap (docs/gaps.md).
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { identityData } from '../../apps/web/src/domains/identity/index.ts';
import { query, resetBackendForTests, SESSION_STORAGE_KEY } from '@ritm/backend';
import { setupPlatform } from '../../apps/web/src/platform/setup.ts';

const MAILPIT = process.env.RITM_MAILPIT_URL ?? 'http://127.0.0.1:54324';
const API = process.env.VITE_BACKEND_URL ?? '';
const KEY = process.env.VITE_BACKEND_PUBLISHABLE_KEY ?? '';

/** A device's localStorage (the SDK keeps the session there, ADR-007). */
class DeviceStorage {
  private items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
  removeItem(key: string): void {
    this.items.delete(key);
  }
  clear(): void {
    this.items.clear();
  }
  key(i: number): string | null {
    return [...this.items.keys()][i] ?? null;
  }
  get length(): number {
    return this.items.size;
  }
}

async function codeFor(email: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const found = (await (
      await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    ).json()) as { messages: { ID: string }[] };
    const id = found.messages[0]?.ID;
    if (id) {
      const message = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { Text: string };
      const code = /\b(\d{6,10})\b/.exec(message.Text)?.[1];
      if (code) return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('no code email arrived in the mail catcher');
}

const run = Date.now().toString(36);
const email = `t001-${run}@example.test`;
let refreshToken = '';

beforeAll(() => {
  expect(API, 'VITE_BACKEND_URL from supabase status').not.toBe('');
  expect(KEY, 'VITE_BACKEND_PUBLISHABLE_KEY from supabase status').not.toBe('');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: new DeviceStorage() });
  setupPlatform(); // Task 704: the web set-up hands the door its settings (import.meta.env) and this device storage
});

afterAll(() => {
  resetBackendForTests();
});

describe('sign-in by emailed code on the local stack', () => {
  test('T-001 a new account signs in by code and sees an empty journal it owns', async () => {
    expect(await identityData.restoreSession()).toEqual({ ok: true, value: null });
    expect(await identityData.requestSignInCode({ email })).toEqual({ ok: true, value: undefined });
    const code = await codeFor(email);
    const verified = await identityData.verifySignInCode({ email, code });
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;
    expect(verified.value.email).toBe(email);

    const profile = await identityData.getMyProfile();
    expect(profile).toEqual({
      ok: true,
      value: { id: verified.value.accountId, email, displayName: null, createdAt: expect.any(String) },
    });
    // The journal tables that exist at this package (consent_core): empty for a new account. Food and workout tables
    // arrive with their packages (WP-031, WP-041), whose tests extend this check.
    expect(await query('consent_relationships', 'id')).toEqual({ ok: true, value: [] });
    expect(await query('consent_grant_versions', 'id')).toEqual({ ok: true, value: [] });
  });

  test('T-005 a wrong code and an unknown address give the same "Sign-in failed" answer', async () => {
    const wrong = await identityData.verifySignInCode({ email, code: '000000' });
    const unknown = await identityData.verifySignInCode({ email: `unknown-${run}@example.test`, code: '000000' });
    expect(wrong).toEqual({ ok: false, error: { kind: 'code_invalid_or_expired' } });
    expect(unknown).toEqual(wrong);
  });

  test('T-002 the session survives a relaunch and an expired access token is refreshed silently', async () => {
    const before = await identityData.restoreSession();
    expect(before.ok && before.value?.email).toBe(email);
    // Relaunch: a new SDK instance reads the same device storage.
    resetBackendForTests();
    const stored = JSON.parse(globalThis.localStorage.getItem(SESSION_STORAGE_KEY) ?? '{}') as {
      expires_at: number;
      access_token: string;
    };
    // The access token is treated as expired, so the SDK must refresh it with the stored refresh token.
    globalThis.localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ ...stored, expires_at: Math.floor(Date.now() / 1000) - 60 }),
    );
    const restored = await identityData.restoreSession();
    expect(restored.ok && restored.value?.email).toBe(email);
    const after = JSON.parse(globalThis.localStorage.getItem(SESSION_STORAGE_KEY) ?? '{}') as {
      access_token: string;
      refresh_token: string;
    };
    expect(after.access_token).not.toBe(stored.access_token);
    refreshToken = after.refresh_token;
    const profile = await identityData.getMyProfile();
    expect(profile.ok && profile.value.email).toBe(email);
  });

  test('T-184 sign-out removes the session from the device and the server refuses its refresh token', async () => {
    expect(refreshToken).not.toBe('');
    await identityData.signOut();
    expect(globalThis.localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(await identityData.restoreSession()).toEqual({ ok: true, value: null });
    expect(await identityData.getMyProfile()).toEqual({ ok: false, error: { kind: 'unauthenticated' } });
    const refresh = await fetch(`${API}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: KEY, 'content-type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    expect(refresh.status).toBeGreaterThanOrEqual(400);
  });
});
