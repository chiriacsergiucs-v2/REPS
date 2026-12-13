import { beforeAll, expect, test } from 'vitest';
import { newAccount, stackConfigured } from './stack.ts';

const API = process.env.VITE_BACKEND_URL ?? '';
const KEY = process.env.VITE_BACKEND_PUBLISHABLE_KEY ?? '';
let accessToken: string;

beforeAll(async () => {
  expect(stackConfigured()).toBe(true);
  const account = await newAccount('ws02-api');
  const { data } = await account.db.auth.getSession();
  if (!data.session) throw new Error('Synthetic WS-02 account has no session');
  accessToken = data.session.access_token;
});

test.each(['anonymous', 'authenticated'] as const)(
  'WS-T-02 WS-T-SEC-01 %s requests cannot reach the private Workspace schema',
  async (caller) => {
    const headers: Record<string, string> = { apikey: KEY };
    if (caller === 'authenticated') {
      headers.Authorization = `Bearer ${accessToken}`;
      const auth = await fetch(`${API}/auth/v1/user`, { headers });
      expect(auth.status).toBe(200);
    }

    const read = await fetch(`${API}/rest/v1/owner_binding?select=singleton`, {
      headers: { ...headers, 'Accept-Profile': 'workspace_private' },
    });
    expect(read.status).toBe(406);
    expect(await read.json()).toMatchObject({ code: 'PGRST106' });

    for (const endpoint of ['owner_binding', 'rpc/require_owner']) {
      const response = await fetch(`${API}/rest/v1/${endpoint}`, {
        method: 'POST',
        headers: { ...headers, 'Content-Profile': 'workspace_private', 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(response.status).toBe(406);
      expect(await response.json()).toMatchObject({ code: 'PGRST106' });
    }
  },
);
