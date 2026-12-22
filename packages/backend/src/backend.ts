// The one network door (EN-5, ADR-016): the only module that imports the backend SDK or makes a request. It holds the
// session (ADR-007: persisted on the device, refreshed silently by the SDK), and turns every SDK answer into a value:
// a transport outcome (`Offline` when the device reports no connection and nothing was sent, `Unconfirmed` when a
// request was sent and no answer came, D-317), `unauthenticated`, a raised SQLSTATE, or the function's JSON body.
// No business rule lives here (WP-025 boundaries); authorization is the database's (ADR-009).
// The SDK is loaded on first use in its own on-demand chunk (G-012), so its realtime, storage and functions clients,
// which this app never uses, are not in the start chunk (they are still in the SDK chunk). It is still imported only
// here, and it talks only to the backend origin.
import type { Session as SdkSession, SupabaseClient } from '@supabase/supabase-js';
import { err, ok, type Result } from '@reps/shared/result';
import type { Offline, Transport, Unauthenticated } from '@reps/shared/errors';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

/** The signed-in session as the app sees it; the tokens stay inside the SDK (ADR-007). */
export type BackendSession = { accountId: AccountId; email: string; expiresAt: Instant };

/** Why the auth API refused: a wrong or expired code and an unknown address are one answer (F-001 E1, TH-003). */
export type AuthRefusal = { kind: 'code_invalid_or_expired' } | { kind: 'rate_limited' } | { kind: 'refused' };

/** The answer to one SQL function call. */
export type RpcOutcome = { kind: 'answer'; body: unknown } | SqlError | Unauthenticated | Transport;

/**
 * What the client gives the door (ADR-032, Task 704): the package reads no browser global, storage or build variable itself.
 * `configureBackend` is called once at start-up (the web app: apps/web/src/platform/setup.ts). Until it is called the
 * door is not configured: the app stays signed out and sends nothing.
 */
export type BackendSettings = {
  /** The backend URL; empty when the build has none (the app then stays signed out and sends nothing). */
  url: string;
  /** The backend's publishable key (row-level security decides every read and write, ADR-009). */
  publishableKey: string;
  /** The path the app is served under, e.g. '/REPS/' (ADR-018); the sign-in link returns to it. */
  basePath: string;
  production: boolean;
  /** This build's number for the minimum-version check (C-PL-05, D-450). */
  clientBuild: number;
};

/** Where the session lives on this device (the web app: the browser's persistent key-value storage). A store may throw; the door treats that as unavailable. */
export interface SessionStore {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

/** The address the app was opened at: the part an email sign-in link fills in. */
export type LaunchLocation = { hash: string; pathname: string; search: string };

/** What the door asks of the device it runs on (the web app: the page's location, history and connection state). */
export interface Environment {
  /** False only when the device reports no connection (D-317); then nothing is sent. */
  isOnline(): boolean;
  /** The address the app was opened at; null where there is none. */
  launchLocation(): LaunchLocation | null;
  /** Replaces the current address with this path and query (drops the fragment), keeping the history state. */
  replaceLaunchPath(pathAndQuery: string): void;
  /** Where the sign-in email's link opens: this app's start page on the same origin; null where there is none. */
  redirectUrl(basePath: string): string | null;
}

export type BackendDeps = { settings: BackendSettings; sessionStore: SessionStore; environment: Environment };

/** Not configured: no backend, no stored session, and a device that reports itself online. */
const UNCONFIGURED: BackendDeps = {
  settings: { url: '', publishableKey: '', basePath: '/', production: false, clientBuild: 0 },
  sessionStore: { get: () => null, set: () => undefined, remove: () => undefined },
  environment: {
    isOnline: () => true,
    launchLocation: () => null,
    replaceLaunchPath: () => undefined,
    redirectUrl: () => null,
  },
};
let deps: BackendDeps = UNCONFIGURED;

/**
 * Gives the door its settings, session store and environment, then takes the sign-in link's tokens from the launch
 * address (`captureLaunchLink`), which the web app's start-up must do before anything else touches the backend. Call it
 * once at start-up; a later call replaces the dependencies (tests).
 */
export function configureBackend(next: BackendDeps): void {
  deps = next;
  captureLaunchLink();
}

/** This build's settings as configured (the command layer reads `clientBuild`). */
export function backendSettings(): BackendSettings {
  return deps.settings;
}

/** True when the device does not report itself offline (D-317). */
export function deviceOnline(): boolean {
  return deps.environment.isOnline();
}

/** The SDK's storage key for the session on this device (ADR-007). */
export const SESSION_STORAGE_KEY = 'reps-auth';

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

/** Takes the link's tokens from the launch address (called by `configureBackend`; tests call it after setting a URL). */
export function captureLaunchLink(): void {
  const location = deps.environment.launchLocation();
  if (!location) return;
  const { hash, pathname, search } = location;
  if (!isAuthFragment(hash)) return;
  try {
    deps.environment.replaceLaunchPath(pathname + search);
  } catch {
    // History unavailable: the fragment stays visible, the session is still taken from it once.
  }
  launchLink = linkTokens(hash);
}

/**
 * A sign-in link that arrives while the app is already running (the phone's warm start, Task 712): the same path as
 * the launch link. Its tokens are taken once into memory, adopted through `currentSession`, and the session answered.
 * Null when the address carries no tokens (not a sign-in link, or an expired-link error): nothing is changed. The
 * fragment is never stored or logged here.
 */
export async function acceptSignInLink(
  location: LaunchLocation,
): Promise<Result<BackendSession | null, Transport> | null> {
  if (!isAuthFragment(location.hash)) return null;
  const tokens = linkTokens(location.hash);
  if (!tokens) return null;
  launchLink = tokens;
  return currentSession();
}

/** Where the sign-in email's link opens: this app's start page on the same origin (allowed in the auth settings). */
function linkTarget(): { emailRedirectTo: string } | Record<string, never> {
  const redirect = deps.environment.redirectUrl(deps.settings.basePath);
  return redirect === null ? {} : { emailRedirectTo: redirect };
}

/** The device's session store, named explicitly so the session lives in one known place (relaunch, sign-out). */
const deviceStorage = {
  getItem: (key: string): string | null => {
    try {
      return deps.sessionStore.get(key);
    } catch {
      return null;
    }
  },
  setItem: (key: string, value: string): void => {
    try {
      deps.sessionStore.set(key, value);
    } catch {
      // Storage unavailable (private mode quota): the session lasts for this page only.
    }
  },
  removeItem: (key: string): void => {
    try {
      deps.sessionStore.remove(key);
    } catch {
      // Nothing was stored.
    }
    if (key === SESSION_STORAGE_KEY) sessionRemoved?.();
  },
};

/** Set while a sign-out waits for the SDK to drop the local session. */
let sessionRemoved: (() => void) | null = null;

/** The longest sign-out waits for the SDK to drop the local session (it may first try to refresh an expired token). */
export const SIGN_OUT_WAIT_MS = 1_000;

/** True when this build has a backend (a url and a publishable key were handed to configureBackend); otherwise nothing is ever sent. */
export function backendConfigured(): boolean {
  return deps.settings.url !== '' && deps.settings.publishableKey !== '';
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
  client ??= createClient(deps.settings.url, deps.settings.publishableKey, {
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

const offline = (): boolean => !deps.environment.isOnline();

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
    const raw = deps.sessionStore.get(SESSION_STORAGE_KEY);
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
 * C-ID-04 transport: removes the session from this device and asks the server to revoke it (scope `local`: this
 * device's session only). Signing out never depends on the network (SCR-002 Offline state): the SDK drops the local
 * session before it sends the revocation, so this returns as soon as it has, and the request goes on by itself.
 */
export async function endSession(): Promise<void> {
  if (!backendConfigured()) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const removed = new Promise<void>((resolve) => {
    sessionRemoved = resolve;
    timer = setTimeout(resolve, SIGN_OUT_WAIT_MS);
  });
  const revoked = (async () => {
    const api = await sdk();
    await api?.auth.signOut({ scope: 'local' });
  })().catch(() => {
    // A lost revocation request changes nothing on this device.
  });
  await Promise.race([removed, revoked]);
  clearTimeout(timer);
  sessionRemoved = null;
  try {
    deps.sessionStore.remove(SESSION_STORAGE_KEY);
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
 * The most rows one read returns: the API's `max_rows` (supabase/config.toml [api]). A read that comes back with this
 * many rows may have been cut by the server, so `query` answers `Truncated` instead of a silently partial list.
 */
export const MAX_ROWS = 1000;

/** A read reached `MAX_ROWS`: the server may have left rows out, so the list is not returned as complete. */
export type Truncated = { kind: 'truncated' };

/**
 * A read of rows the database lets this session see (row-level security decides, ADR-009). `equals` narrows the
 * request to rows whose column equals the value (`column=eq.value`, G-026); it only asks for less, never for more
 * than row-level security admits. `between` narrows a column to an inclusive range (`column=gte.from&column=lte.to`),
 * for a read over a span of civil dates; it too only asks for less. `order` sorts on the server. The read runs under
 * the D-451 timeout (`Unconfirmed` when no answer comes), and a read that reaches `MAX_ROWS` answers `Truncated`.
 */
export async function query<Row>(
  table: string,
  columns: string,
  equals: Readonly<Record<string, string>> = {},
  between?: Readonly<{ column: string; from: string; to: string }>,
  order?: Readonly<{ column: string; ascending: boolean }>,
): Promise<Result<Row[], ReadFault>> {
  if (!backendConfigured() || offline()) return err<Offline>({ kind: 'offline' });
  const api = await sdkOrNull();
  if (!api) return err<Offline>({ kind: 'offline' });
  try {
    let request = api.from(table).select(columns);
    for (const [column, value] of Object.entries(equals)) request = request.eq(column, value);
    if (between) request = request.gte(between.column, between.from).lte(between.column, between.to);
    const sorted = order ? request.order(order.column, { ascending: order.ascending }) : request;
    const answered = await withTimeout((signal) => sorted.abortSignal(signal));
    if (answered.timedOut) return err({ kind: 'unconfirmed' });
    const { data, error, status } = answered.value;
    if (!error) {
      const rows = (data ?? []) as Row[];
      return rows.length >= MAX_ROWS ? err<Truncated>({ kind: 'truncated' }) : ok(rows);
    }
    if (status === 401) return err({ kind: 'unauthenticated' });
    if (status === 0 || !error.code) return err({ kind: 'unconfirmed' });
    return err({ kind: 'sql_error', sqlstate: error.code });
  } catch {
    return err({ kind: 'unconfirmed' });
  }
}

/** The database refused or failed a request; the SQLSTATE stays inside the data layer. */
export type SqlError = { kind: 'sql_error'; sqlstate: string };

/** Every way a read through `query` or `callFunction` can fail before an answer arrives. */
export type ReadFault = Unauthenticated | Transport | Truncated | SqlError;

/** Tests only: drops the SDK instance so the next call builds a new one (a relaunch). */
export function resetBackendForTests(): void {
  client?.auth.stopAutoRefresh().catch(() => undefined);
  client = null;
  launchLink = null;
  linkAdoption = null;
  waitingListeners.clear();
}
