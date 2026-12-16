// The one network door (EN-5, ADR-016): the only module that imports the backend SDK or makes a request. It holds the
// session (ADR-007: persisted on the device, refreshed silently by the SDK), and turns every SDK answer into a value:
// a transport outcome (`Offline` when the device reports no connection and nothing was sent, `Unconfirmed` when a
// request was sent and no answer came, D-317), `unauthenticated`, a raised SQLSTATE, or the function's JSON body.
// No business rule lives here (WP-025 boundaries); authorization is the database's (ADR-009).
// The SDK is loaded on first use in its own on-demand chunk (G-012), so its realtime, storage and functions clients,
// which this app never uses, are not in the start chunk (they are still in the SDK chunk). It is still imported only
// here, and it talks only to the backend origin.
import type { Session as SdkSession, SupabaseClient } from '@supabase/supabase-js';
import { config } from '../config.ts';
import { err, ok, type Result } from '../../shared/result.ts';
import type { Offline, Transport, Unauthenticated } from '../../shared/errors.ts';
import type { AccountId } from '../../shared/ids.ts';
import type { Instant } from '../../shared/time.ts';

/** The signed-in session as the app sees it; the tokens stay inside the SDK (ADR-007). */
export type BackendSession = { accountId: AccountId; email: string; expiresAt: Instant };

/** Why the auth API refused: a wrong or expired code and an unknown address are one answer (F-001 E1, TH-003). */
export type AuthRefusal = { kind: 'code_invalid_or_expired' } | { kind: 'rate_limited' } | { kind: 'refused' };

/** The answer to one SQL function call. */
export type RpcOutcome =
  { kind: 'answer'; body: unknown } | { kind: 'sql_error'; sqlstate: string } | Unauthenticated | Transport;

/** The SDK's storage key for the session on this device (localStorage, ADR-007). */
export const SESSION_STORAGE_KEY = 'ritm-auth';

type Sdk = Pick<typeof import('@supabase/supabase-js'), 'createClient' | 'isAuthApiError'>;

let client: SupabaseClient | null = null;
/** The SDK functions once loaded; `isAuthApiError` is read from them (refusal). */
let sdkModule: Sdk | null = null;
let loading: Promise<Sdk> | null = null;

/** Loads the SDK chunk once, naming only what is used so the rest is left out; a failed load is retried next call. */
function loadSdk(): Promise<Sdk> {
  loading ??= (async () => {
    const { createClient, isAuthApiError } = await import('@supabase/supabase-js');
    sdkModule = { createClient, isAuthApiError };
    return sdkModule;
  })().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** The session tokens an email sign-in link puts in the URL fragment (ADR-007 R-03); null when there are none. */
export function linkTokens(hash: string): { access_token: string; refresh_token: string } | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const access = params.get('access_token');
  const refresh = params.get('refresh_token');
  return access && refresh ? { access_token: access, refresh_token: refresh } : null;
}

/** True when the fragment is an answer from the auth API (tokens or an expired-link error), never an app value. */
const isAuthFragment = (hash: string): boolean => /(^#|&)(access_token|error_code|error)=/.test(hash);

/**
 * Read once when the app loads, before the router runs: a link from the sign-in email opens the app with the session
 * in the fragment. The fragment is removed from the address bar at once so the tokens never stay in history.
 */
let launchLink: { access_token: string; refresh_token: string } | null = null;

/** Takes the link's tokens from the current URL (called once at module load; tests call it after setting a URL). */
export function captureLaunchLink(): void {
  if (typeof window === 'undefined') return;
  const { hash, pathname, search } = window.location;
  if (!isAuthFragment(hash)) return;
  try {
    window.history.replaceState(window.history.state, '', pathname + search);
  } catch {
    // History unavailable: the fragment stays visible, the session is still taken from it once.
  }
  launchLink = linkTokens(hash);
}
captureLaunchLink();

/** Where the sign-in email's link opens: this app's start page on the same origin (allowed in the auth settings). */
function linkTarget(): { emailRedirectTo: string } | Record<string, never> {
  if (typeof window === 'undefined') return {};
  return { emailRedirectTo: new URL(config.basePath, window.location.origin).href };
}

/** The device's localStorage, named explicitly so the session lives in one known place (relaunch, sign-out). */
const deviceStorage = {
  getItem: (key: string): string | null => {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // Storage unavailable (private mode quota): the session lasts for this page only.
    }
  },
  removeItem: (key: string): void => {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // Nothing was stored.
    }
  },
};

/** True when this build has a backend (VITE_BACKEND_URL and the publishable key); otherwise nothing is ever sent. */
export function backendConfigured(): boolean {
  return config.backendUrl !== '' && config.backendKey !== '';
}

/** Session listeners asked for before the SDK loaded (onSessionChange); registered by the first load that succeeds. */
const waitingListeners = new Set<(api: SupabaseClient) => void>();

/** The SDK client, built on first use; null without a backend. Rejects when the SDK chunk cannot be loaded. */
async function sdk(): Promise<SupabaseClient | null> {
  if (!backendConfigured()) return null;
  const api = await sdkClient();
  for (const register of [...waitingListeners]) {
    try {
      register(api);
    } catch {
      // A listener the SDK refused stays waiting for the next load; the SDK itself is loaded, so this call goes on.
    }
  }
  return api;
}

async function sdkClient(): Promise<SupabaseClient> {
  const { createClient } = await loadSdk();
  client ??= createClient(config.backendUrl, config.backendKey, {
    auth: {
      storageKey: SESSION_STORAGE_KEY,
      storage: deviceStorage,
      persistSession: true,
      autoRefreshToken: true, // session refresh (WP-025): the SDK renews the access token before it expires
      detectSessionInUrl: false, // the email link's fragment is read once at load (launchLink, ADR-007 R-03)
      flowType: 'implicit',
    },
  });
  return client;
}

/**
 * The SDK client, or null when its chunk could not be loaded: nothing was sent to the backend, so a command reports
 * `Offline` (D-317) and may be retried. The device itself may still be online (a failed chunk fetch, a stale service
 * worker): `Offline` here means only that no request left the device.
 */
async function sdkOrNull(): Promise<SupabaseClient | null> {
  try {
    return await sdk();
  } catch {
    return null;
  }
}

/**
 * D-451: the longest the client waits for the answer to a command or a sign-in request. After it the request is
 * aborted and the result is `Unconfirmed` (sent, no answer; safe to retry with the same operation id, ADR-010, BR-019).
 */
export const REQUEST_TIMEOUT_MS = 30_000;

/**
 * Runs one request with an abort signal and the timeout. A request that ignores the signal (the auth API takes none)
 * still ends at the timeout: the race resolves to `timedOut` and the late answer is dropped.
 */
export async function withTimeout<T>(
  run: (signal: AbortSignal) => PromiseLike<T>,
): Promise<{ timedOut: false; value: T } | { timedOut: true }> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<{ timedOut: true }>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve({ timedOut: true });
    }, REQUEST_TIMEOUT_MS);
  });
  try {
    const answer = Promise.resolve(run(controller.signal)).then((value) => ({ timedOut: false as const, value }));
    answer.catch(() => undefined); // a rejection after the timeout won the race is not an unhandled one
    return await Promise.race([answer, expired]);
  } finally {
    clearTimeout(timer);
  }
}

const offline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

function toSession(session: SdkSession | null): BackendSession | null {
  if (!session) return null;
  const expires = session.expires_at ? new Date(session.expires_at * 1000).toISOString() : '';
  return {
    accountId: session.user.id as AccountId,
    email: session.user.email ?? '',
    expiresAt: expires as Instant,
  };
}

/** A status-0 or retryable SDK error means the request may have left the device with no answer (D-317). */
function isTransportFailure(
  error: { name?: string | undefined; status?: number | undefined } | null | undefined,
): boolean {
  return Boolean(
    error && (error.name === 'AuthRetryableFetchError' || error.status === 0 || error.status === undefined),
  );
}

function refusal(error: unknown): AuthRefusal | Transport {
  if (sdkModule?.isAuthApiError(error)) {
    if (error.status === 429) return { kind: 'rate_limited' };
    if (error.status >= 500) return { kind: 'unconfirmed' };
    return { kind: 'code_invalid_or_expired' };
  }
  if (isTransportFailure(error as { name?: string; status?: number } | null)) return { kind: 'unconfirmed' };
  return { kind: 'refused' };
}

/**
 * C-ID-01 transport: asks the auth API to email a one-time code and a link back to this app (ADR-007 R-03: the hosted
 * free plan's email carries only the link); the account is created on first sign-in.
 */
export async function requestEmailCode(email: string): Promise<Result<void, AuthRefusal | Transport>> {
  if (!backendConfigured() || offline()) return err<Offline>({ kind: 'offline' });
  const api = await sdkOrNull();
  if (!api) return err<Offline>({ kind: 'offline' });
  try {
    const sent = await withTimeout(() =>
      api.auth.signInWithOtp({ email, options: { shouldCreateUser: true, ...linkTarget() } }),
    );
    if (sent.timedOut) return err({ kind: 'unconfirmed' });
    const { error } = sent.value;
    return error ? err(refusal(error)) : ok(undefined);
  } catch {
    return err({ kind: 'unconfirmed' });
  }
}

/** C-ID-02 transport: checks the typed code and starts the session. */
export async function verifyEmailCode(
  email: string,
  code: string,
): Promise<Result<BackendSession, AuthRefusal | Transport>> {
  if (!backendConfigured() || offline()) return err<Offline>({ kind: 'offline' });
  const api = await sdkOrNull();
  if (!api) return err<Offline>({ kind: 'offline' });
  try {
    const checked = await withTimeout(() => api.auth.verifyOtp({ email, token: code, type: 'email' }));
    if (checked.timedOut) return err({ kind: 'unconfirmed' });
    const { data, error } = checked.value;
    if (error) return err(refusal(error));
    const session = toSession(data.session);
    return session ? ok(session) : err({ kind: 'code_invalid_or_expired' });
  } catch {
    return err({ kind: 'unconfirmed' });
  }
}

/** The session stored on this device, read without a request (an offline relaunch keeps the account, ADR-010). */
export function storedSession(): BackendSession | null {
  try {
    const raw = globalThis.localStorage?.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { user?: { id?: unknown; email?: unknown }; expires_at?: unknown };
    if (typeof parsed.user?.id !== 'string') return null;
    const expiresAt = typeof parsed.expires_at === 'number' ? new Date(parsed.expires_at * 1000).toISOString() : '';
    return {
      accountId: parsed.user.id as AccountId,
      email: typeof parsed.user.email === 'string' ? parsed.user.email : '',
      expiresAt: expiresAt as Instant,
    };
  } catch {
    return null;
  }
}

/** The link's adoption while it runs; null when none is. A refused link answers null (the stored session is used). */
let linkAdoption: Promise<Result<BackendSession | null, Transport> | null> | null = null;

async function adoptLink(
  api: SupabaseClient,
  link: { access_token: string; refresh_token: string },
): Promise<Result<BackendSession | null, Transport> | null> {
  const { data, error } = await api.auth.setSession(link);
  if (!error && data.session) return ok(toSession(data.session));
  if (error && isTransportFailure(error)) return err({ kind: 'unconfirmed' });
  return null;
}

/**
 * C-ID-03 transport: the session from an email sign-in link opened at launch, else the stored session, refreshed
 * silently when its access token has expired. A refused link falls back to the stored session.
 */
export async function currentSession(): Promise<Result<BackendSession | null, Transport>> {
  if (!backendConfigured()) return ok(null);
  const api = await sdkOrNull();
  if (!api) return err({ kind: 'unconfirmed' });
  try {
    const link = launchLink;
    launchLink = null;
    if (link) {
      // One adoption for the link, shared by every call made while it runs: the link is taken once, so a second
      // restore (React strict mode runs the launch effect twice in development) must wait for it, not read the
      // storage before it is written and conclude there is no session.
      const adopting = adoptLink(api, link);
      linkAdoption = adopting;
      void adopting.finally(() => {
        if (linkAdoption === adopting) linkAdoption = null;
      });
    }
    if (linkAdoption) {
      const adopted = await linkAdoption;
      if (adopted) return adopted;
    }
    const { data, error } = await api.auth.getSession();
    if (error) return isTransportFailure(error) ? err({ kind: 'unconfirmed' }) : ok(null);
    return ok(toSession(data.session));
  } catch {
    return err({ kind: 'unconfirmed' });
  }
}

/**
 * C-ID-04 transport: removes the session from this device first, then asks the server to revoke it (scope `local`:
 * this device's session only). Signing out never depends on the network (SCR-002 Offline state).
 */
export async function endSession(): Promise<void> {
  if (!backendConfigured()) return;
  try {
    const api = await sdk();
    await api?.auth.signOut({ scope: 'local' });
  } catch {
    // The SDK removed the local session before sending; a lost revocation request changes nothing on this device.
  }
  try {
    globalThis.localStorage?.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing was stored.
  }
}

/**
 * Calls `notify` when the session ends without a sign-out from this app (refresh refused, revoked elsewhere) or
 * starts or changes. Returns the unsubscribe function.
 */
export function onSessionChange(notify: (session: BackendSession | null) => void): () => void {
  if (!backendConfigured()) return () => undefined;
  let unsubscribe: (() => void) | null = null;
  let ended = false;
  const register = (api: SupabaseClient) => {
    if (ended || unsubscribe) return;
    const { data } = api.auth.onAuthStateChange((_event, session) => notify(toSession(session)));
    waitingListeners.delete(register);
    unsubscribe = () => data.subscription.unsubscribe();
  };
  // When this load fails, the listener waits for the next load that succeeds (any later call loads again).
  waitingListeners.add(register);
  void sdkOrNull().then((api) => {
    try {
      if (api) register(api);
    } catch {
      // Refused by the SDK: the listener stays waiting for the next load.
    }
  });
  return () => {
    ended = true;
    waitingListeners.delete(register);
    unsubscribe?.();
  };
}

/** Calls one SQL function in `public` with named arguments (ADR-006: every write is one function call). */
export async function callFunction(name: string, args: Record<string, unknown>): Promise<RpcOutcome> {
  if (!backendConfigured() || offline()) return { kind: 'offline' };
  const api = await sdkOrNull();
  if (!api) return { kind: 'offline' };
  try {
    const answered = await withTimeout((signal) => api.rpc(name, args).abortSignal(signal));
    if (answered.timedOut) return { kind: 'unconfirmed' };
    const { data, error, status } = answered.value;
    if (!error) return { kind: 'answer', body: data };
    if (status === 401) return { kind: 'unauthenticated' };
    if (status === 0 || !error.code) return { kind: 'unconfirmed' };
    return { kind: 'sql_error', sqlstate: error.code };
  } catch {
    return { kind: 'unconfirmed' };
  }
}

/**
 * A read of rows the database lets this session see (row-level security decides, ADR-009). `equals` narrows the
 * request to rows whose column equals the value (`column=eq.value`, G-026); it only asks for less, never for more
 * than row-level security admits.
 */
export async function query<Row>(
  table: string,
  columns: string,
  equals: Readonly<Record<string, string>> = {},
): Promise<Result<Row[], Unauthenticated | Transport | { kind: 'sql_error'; sqlstate: string }>> {
  if (!backendConfigured() || offline()) return err<Offline>({ kind: 'offline' });
  const api = await sdkOrNull();
  if (!api) return err<Offline>({ kind: 'offline' });
  try {
    let request = api.from(table).select(columns);
    for (const [column, value] of Object.entries(equals)) request = request.eq(column, value);
    const { data, error, status } = await request;
    if (!error) return ok((data ?? []) as Row[]);
    if (status === 401) return err({ kind: 'unauthenticated' });
    if (status === 0 || !error.code) return err({ kind: 'unconfirmed' });
    return err({ kind: 'sql_error', sqlstate: error.code });
  } catch {
    return err({ kind: 'unconfirmed' });
  }
}

/** Tests only: drops the SDK instance so the next call builds a new one (a relaunch). */
export function resetBackendForTests(): void {
  client?.auth.stopAutoRefresh().catch(() => undefined);
  client = null;
  launchLink = null;
  linkAdoption = null;
  waitingListeners.clear();
}
