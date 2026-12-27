// The identity data adapter (C-ID-01..C-ID-20): how sign-in answers, rows and function answers become the app's values,
// and which command each write sends. The backend door and the command runner are fakes. The dashboard layout methods
// are in layout-record.test.ts.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId } from '@reps/shared/ids';

const door = vi.hoisted(() => ({
  runCommand: vi.fn(),
  retryCommand: vi.fn(),
  query: vi.fn(),
  callFunction: vi.fn(),
  requestEmailCode: vi.fn(),
  verifyEmailCode: vi.fn(),
  currentSession: vi.fn(),
  storedSession: vi.fn(),
  linkedAccount: vi.fn(),
  adoptLinkedAccount: vi.fn(),
  onSessionChange: vi.fn(),
}));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  ...door,
}));

const { identityData, signInLinkData, toAppSettings } = await import('@reps/domain-identity/data');

const ME = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const opts = { operationId: '0a000000-0000-4000-8000-000000000001' as OperationId, accountId: ME };
const session = { accountId: ME, email: 'a@example.test', expiresAt: '2027-01-01T00:00:00.000Z' };
const ok = <T>(value: T) => ({ ok: true as const, value });
const fail = <E>(error: E) => ({ ok: false as const, error });
const answer = (body: unknown) => ({ kind: 'answer' as const, body });
const sent = () => door.runCommand.mock.calls.at(-1) as [string, Record<string, unknown>, Record<string, unknown>];

beforeEach(() => vi.resetAllMocks());

describe('sign-in', () => {
  test('a refused code reads as wrong or expired; a rate limit stays itself', async () => {
    door.verifyEmailCode.mockResolvedValueOnce(fail({ kind: 'refused' }));
    expect(await identityData.verifySignInCode({ email: 'a@example.test', code: '1' })).toEqual(
      fail({ kind: 'code_invalid_or_expired' }),
    );
    door.requestEmailCode.mockResolvedValueOnce(fail({ kind: 'rate_limited' }));
    expect(await identityData.requestSignInCode({ email: 'a@example.test' })).toEqual(fail({ kind: 'rate_limited' }));
  });

  test('offline, the stored session keeps the account; with none the transport error stands', async () => {
    door.currentSession.mockResolvedValue(fail({ kind: 'offline' }));
    door.storedSession.mockReturnValueOnce(session).mockReturnValueOnce(null);
    expect(await identityData.restoreSession()).toEqual(ok(session));
    expect(await identityData.restoreSession()).toEqual(fail({ kind: 'offline' }));
    door.currentSession.mockResolvedValueOnce(ok(null));
    expect(await identityData.restoreSession()).toEqual(ok(null));
  });

  test('a waiting sign-in link shows its email and its refusal is read as an expired code', async () => {
    door.linkedAccount.mockReturnValueOnce(session).mockReturnValueOnce(null);
    expect(signInLinkData.waiting()).toEqual({ email: 'a@example.test' });
    expect(signInLinkData.waiting()).toBeNull();
    door.adoptLinkedAccount.mockResolvedValueOnce(fail({ kind: 'refused' }));
    expect(await signInLinkData.accept()).toEqual(fail({ kind: 'code_invalid_or_expired' }));
    door.adoptLinkedAccount.mockResolvedValueOnce(ok(session));
    expect(await signInLinkData.accept()).toEqual(ok(session));
  });

  test('watchSession passes the session, then null when it ends', () => {
    const notify = vi.fn();
    identityData.watchSession(notify);
    const onChange = door.onSessionChange.mock.calls[0]?.[0] as (s: unknown) => void;
    onChange(session);
    onChange(null);
    expect(notify.mock.calls).toEqual([[session], [null]]);
  });
});

describe('reads', () => {
  test('the profile row is renamed to the app keys; no row means signed out', async () => {
    door.query.mockResolvedValueOnce(ok([{ id: ME, email: 'a@example.test', display_name: null, created_at: 'c' }]));
    expect(await identityData.getMyProfile()).toEqual(
      ok({ id: ME, email: 'a@example.test', displayName: null, createdAt: 'c' }),
    );
    door.query.mockResolvedValueOnce(ok([]));
    expect(await identityData.getMyProfile()).toEqual(fail({ kind: 'unauthenticated' }));
  });

  test('consent rows keep the withdrawal time; a database error never reads as a sign-out', async () => {
    door.query.mockResolvedValueOnce(ok([{ id: 'c1', text_version: 'v1', given_at: 'g', withdrawn_at: 'w' }]));
    expect(await identityData.getHealthConsents()).toEqual(
      ok([{ id: 'c1', textVersion: 'v1', givenAt: 'g', withdrawnAt: 'w' }]),
    );
    door.query.mockResolvedValueOnce(fail({ kind: 'sql_error', sqlstate: 'XX000' }));
    expect(await identityData.getHealthConsents()).toEqual(fail({ kind: 'unconfirmed' }));
  });

  test('the onboarding flag is true only when a time is stored', async () => {
    door.query
      .mockResolvedValueOnce(ok([{ onboarding_seen_at: 't' }]))
      .mockResolvedValueOnce(ok([{ onboarding_seen_at: null }]))
      .mockResolvedValueOnce(ok([]));
    expect(await identityData.getOnboardingSeen?.()).toEqual(ok(true));
    expect(await identityData.getOnboardingSeen?.()).toEqual(ok(false));
    expect(await identityData.getOnboardingSeen?.()).toEqual(fail({ kind: 'not_found' }));
  });

  test('app settings: known values win, unknown ones keep the fallback and revision 1', () => {
    const settings = toAppSettings([
      { key: 'glass_allowed', value: 'false', revision: 4 },
      { key: 'default_mode', value: 'no-such-mode', revision: 2 },
    ]);
    expect(settings.defaults.glassAllowed).toBe(false);
    expect(settings.defaults.mode).toBe(toAppSettings([]).defaults.mode);
    expect(settings.revisions).toEqual({ default_mode: 2, default_surface: 1, glass_allowed: 4 });
  });

  test('admin status is true only for an explicit true', async () => {
    door.callFunction.mockResolvedValueOnce(answer({ ok: true, value: { isAdmin: true } }));
    expect(await identityData.isAdmin()).toEqual(ok(true));
    door.callFunction.mockResolvedValueOnce(answer({ ok: true, value: {} }));
    expect(await identityData.isAdmin()).toEqual(ok(false));
    door.callFunction.mockResolvedValueOnce(answer({ ok: false }));
    expect(await identityData.isAdmin()).toEqual(fail({ kind: 'unauthenticated' }));
  });

  test('the recall state is null until dismissed, and a missing revision is 1', async () => {
    door.callFunction.mockResolvedValueOnce(answer({ ok: true, value: null }));
    expect(await identityData.getRecallState()).toEqual(ok(null));
    door.callFunction.mockResolvedValueOnce(answer({ ok: true, value: { recallDismissedUntil: '2027-01-08' } }));
    expect(await identityData.getRecallState()).toEqual(ok({ recallDismissedUntil: '2027-01-08', revision: 1 }));
    door.callFunction.mockResolvedValueOnce({ kind: 'offline' });
    expect(await identityData.getRecallState()).toEqual(fail({ kind: 'offline' }));
  });

  const preference = {
    kind: 'meal_reminder',
    localTime: '08:00',
    timeZone: 'Europe/Bucharest',
    weekdays: [1, 3],
    channel: 'email',
    enabled: true,
    revision: 2,
  };

  test('a notification row that does not parse is dropped, not shown wrong', async () => {
    door.callFunction.mockResolvedValueOnce(
      answer({ ok: true, value: [preference, { ...preference, weekdays: [9] }, { ...preference, channel: 'sms' }] }),
    );
    expect(await identityData.getNotificationPreferences()).toEqual(ok([preference]));
  });

  test('a stale preference save answers the parsed current row; an unparsable saved row is invalid', async () => {
    door.runCommand.mockResolvedValueOnce(fail({ kind: 'stale_revision', current: preference }));
    const stale = await identityData.saveNotificationPreference({ draft: preference as never, baseRevision: 1 }, opts);
    expect(stale).toEqual(fail({ kind: 'stale_revision', current: preference }));
    expect(sent()[1]).toEqual({ p_input: { ...preference, baseRevision: 1 } });
    door.runCommand.mockResolvedValueOnce(ok({ kind: 'meal_reminder' }));
    const saved = await identityData.saveNotificationPreference({ draft: preference as never, baseRevision: 0 }, opts);
    expect(saved).toEqual(fail({ kind: 'invalid', field: 'kind', code: 'invalid' }));
  });
});

describe('writes', () => {
  test('giving consent is retried by the person only: it is not stored as a pending command', async () => {
    door.retryCommand.mockResolvedValueOnce(ok({}));
    await identityData.giveHealthConsent(opts);
    expect(door.retryCommand).toHaveBeenCalledWith(
      'identity_give_health_consent',
      { p_text_version: expect.any(String) },
      opts.operationId,
    );
    expect(door.runCommand).not.toHaveBeenCalled();
  });

  test('a setting save names the setting it overwrites', async () => {
    await identityData.setAppSetting({ key: 'default_mode', value: 'dark', baseRevision: 3 }, opts);
    expect(sent()).toEqual([
      'admin_set_app_setting',
      { p_key: 'default_mode', p_value: 'dark', p_base_revision: 3 },
      { ...opts, overwrites: JSON.stringify(['app_setting', 'default_mode']) },
    ]);
  });
});
