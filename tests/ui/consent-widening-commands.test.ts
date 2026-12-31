// A command that widens access (a share grant, the health consent) must not outlive the answer the person saw: it leaves
// no pending record for the next launch. A command that narrows access stays recorded and is resent (D-427).
import { IDBFactory } from 'fake-indexeddb';
import { vi, afterEach, beforeEach, describe, expect, test } from 'vitest';
import { configureBackend, newOperationId } from '@reps/backend';
import { pendingCommands } from '@reps/device';
import { consentData } from '@reps/domain-consent/data';
import { identityData } from '@reps/domain-identity/data';
import { closeDeviceStore } from '../../apps/web/src/platform/device-store/index.ts';
import { webEnvironment, webSessionStore } from '../../apps/web/src/platform/setup.ts';
import type { AccountId, Uuid } from '@reps/shared/ids';

// A configured backend whose requests are lost on the way (status 0): the command answers `unconfirmed`.
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { stopAutoRefresh: async () => undefined },
    rpc: () => ({ abortSignal: async () => ({ data: null, error: { message: 'lost' }, status: 0 }) }),
  }),
  isAuthApiError: () => false,
}));
configureBackend({
  settings: {
    url: 'https://backend.example.test',
    publishableKey: 'sb_publishable_test',
    basePath: '/REPS/',
    production: false,
    clientBuild: 0,
  },
  sessionStore: webSessionStore,
  environment: webEnvironment,
});

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const REL = 'aa000000-0000-4000-8000-000000000001' as Uuid;
const opts = () => ({ operationId: newOperationId(), accountId: A });
const pendingNames = async () => {
  const listed = await pendingCommands.list(A);
  return listed.ok ? listed.value.map((c) => c.name) : listed;
};
// Every request is lost on the way.
const grant = (state: 'shared' | 'not_shared') =>
  consentData.changeGrant({ relationshipId: REL, category: 'workouts', state, baseVersion: 1 }, opts());

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});
afterEach(async () => {
  await closeDeviceStore();
});

describe('commands that widen consent', () => {
  test('sharing is not kept for a resend; revoking is', async () => {
    expect((await grant('shared')).ok).toBe(false);
    expect(await pendingNames()).toEqual([]);
    expect((await grant('not_shared')).ok).toBe(false);
    expect(await pendingNames()).toEqual(['consent_change_grant']);
  });

  test('the health consent is not kept for a resend; its withdrawal is', async () => {
    expect((await identityData.giveHealthConsent(opts())).ok).toBe(false);
    expect(await pendingNames()).toEqual([]);
    expect((await identityData.withdrawHealthConsent(opts())).ok).toBe(false);
    expect(await pendingNames()).toEqual(['identity_withdraw_health_consent']);
  });
});
