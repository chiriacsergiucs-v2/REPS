// Audit P2-02 (BR-019, D-427): the launch resend stops when the stored session's account changes; the rest waits.
import { describe, expect, test, vi } from 'vitest';
import type { AccountId } from '@reps/shared/ids';

const device = vi.hoisted(() => ({ list: vi.fn(), put: vi.fn(), remove: vi.fn() }));
vi.mock('@reps/device', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/device')>()),
  pendingCommands: device,
}));
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { stopAutoRefresh: async () => undefined } }),
  isAuthApiError: () => false,
}));

const { configureBackend, resendPendingCommands } = await import('@reps/backend');

let account = 'account-a';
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

describe('resendPendingCommands and the signed-in account', () => {
  test('account B signed in mid-resend: no further command of A is sent', async () => {
    const commands = ['op-1', 'op-2', 'op-3'].map((operationId) => ({ operationId, name: 'x', input: {} }));
    device.list.mockResolvedValue({ ok: true, value: commands });
    const send = vi.fn(async () => {
      account = 'account-b';
      return { kind: 'answer' as const, body: { ok: true, value: {} } };
    });
    const done = await resendPendingCommands('account-a' as AccountId, send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(done.ok && done.value).toMatchObject({ resent: 1, answered: 1, stillPending: 2 });
    expect(device.remove.mock.calls).toEqual([['op-1']]);
  });
});
