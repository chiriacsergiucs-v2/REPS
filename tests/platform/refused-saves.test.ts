// Audit 2026-12-28: a resent save the server refuses is kept for the app's notice, without its input, until closed.
import { describe, expect, test, vi } from 'vitest';
import type { AccountId } from '@reps/shared/ids';

const stored = vi.hoisted(() => new Map<string, Record<string, unknown>>());
vi.mock('@reps/device', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/device')>()),
  pendingCommands: {
    list: async () => ({ ok: true, value: [...stored.values()] }),
    put: async (command: { operationId: string }) => {
      stored.set(command.operationId, command);
      return { ok: true };
    },
    remove: async (id: string) => {
      stored.delete(id);
      return { ok: true };
    },
  },
}));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { stopAutoRefresh: async () => undefined } }),
  isAuthApiError: () => false,
}));

const { configureBackend, dismissRefusedSaves, hasRefusedSaves, resendPendingCommands } = await import('@reps/backend');
const account = 'account-a' as AccountId;

configureBackend({
  settings: {
    url: 'https://backend.example.test',
    publishableKey: 'sb_publishable_test',
    basePath: '/REPS/',
    production: false,
    clientBuild: 0,
  },
  sessionStore: {
    get: () => JSON.stringify({ user: { id: account } }),
    set: () => undefined,
    remove: () => undefined,
  },
  environment: {
    isOnline: () => true,
    launchLocation: () => null,
    replaceLaunchPath: () => undefined,
    redirectUrl: () => 'https://app.example.test/REPS/',
  },
});

const pending = (operationId: string, name: string) => ({
  accountId: account,
  operationId,
  name,
  createdAt: '2026-12-28T00:00:00Z',
  input: { note: 'private' },
});

describe('a refused resend', () => {
  test('is kept without its input, is not sent again, and leaves on dismiss; an import is left to its own notice', async () => {
    stored.set('op-1', pending('op-1', 'x'));
    stored.set('op-2', pending('op-2', 'transfer_import_batch'));
    const send = vi.fn(async () => ({
      kind: 'answer' as const,
      body: { ok: false, error: { kind: 'consent_required' } },
    }));

    await resendPendingCommands(account, send);
    expect(hasRefusedSaves(account)).toBe(true);
    expect([...stored.keys()]).toEqual(['op-1']);
    expect(stored.get('op-1')).toMatchObject({ input: null, refused: 'consent_required' });

    send.mockClear();
    await resendPendingCommands(account, send);
    expect(send).not.toHaveBeenCalled();

    await dismissRefusedSaves(account);
    expect(hasRefusedSaves(account)).toBe(false);
    expect(stored.size).toBe(0);
  });
});
