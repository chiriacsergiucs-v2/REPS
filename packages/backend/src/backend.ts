// The one network door (EN-5, ADR-016): the only module that imports the backend SDK or makes a request. It holds the
// session (ADR-007: persisted on the device, refreshed silently by the SDK), and turns every SDK answer into a value:
// a transport outcome (`Offline` when the device reports no connection and nothing was sent, `Unconfirmed` when a
// request was sent and no answer came, D-317), `unauthenticated`, a raised SQLSTATE, or the function's JSON body.
// No business rule lives here (WP-025 boundaries); authorization is the database's (ADR-009).
// The SDK is loaded on first use in its own on-demand chunk (G-012), so its realtime, storage and functions clients,
// which only uploadFile (storage) uses or nothing does, are not in the start chunk (they are still in the SDK chunk).
// It is still imported only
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

/**
 * The email this device asked a sign-in code for (ADR-050): a link for it signs in without a question. Kept only until
 * sign-in or sign-out; never the code.
 */
export const REQUESTED_EMAIL_KEY = 'reps-auth-requested-email';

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
  },
};

/**
 * One client's view of the device's session store. Sign-out takes it away (Task 881): supabase-js cannot cancel a
 * `signOut` that hangs, so after `detach` this client reads and writes only a copy in memory and can never touch a
 * session stored later (the next account's).
 */
function clientStorage() {
  let kept: Map<string, string> | null = null;
  let removed: () => void = () => undefined;
  return {
    adapter: {
      getItem: (key: string): string | null => (kept ? (kept.get(key) ?? null) : deviceStorage.getItem(key)),
      setItem: (key: string, value: string): void => {
        if (kept) kept.set(key, value);
        else deviceStorage.setItem(key, value);
      },
      removeItem: (key: string): void => {
        if (!kept) return deviceStorage.removeItem(key);
        kept.delete(key);
        if (key === SESSION_STORAGE_KEY) removed();
      },
    },
    /** Cuts the client off, keeping `session` for its revocation; resolves when the client removes that copy. */
    detach(session: string | null): Promise<void> {
      kept = new Map(session === null ? [] : [[SESSION_STORAGE_KEY, session]]);
      return new Promise((resolve) => {
        removed = resolve;
      });
    },
  };
}

type ClientStorage = ReturnType<typeof clientStorage>;

/** `client`'s storage view. */
let clientView: ClientStorage | null = null;

/** True when this build has a backend (a url and a publishable key were handed to configureBackend); otherwise nothing is ever sent. */
export function backendConfigured(): boolean {
  return deps.settings.url !== '' && deps.settings.publishableKey !== '';
}

/** Session listeners (onSessionChange): each is registered on every client built, by its first successful load. */
const sessionListeners = new Set<(api: SupabaseClient) => void>();

/** The SDK client, built on first use; null without a backend. Rejects when the SDK chunk cannot be loaded. */
async function sdk(): Promise<SupabaseClient | null> {
  if (!backendConfigured()) return null;
  const api = await sdkClient();
  for (const register of [...sessionListeners]) {
    try {
      register(api);
    } catch {
      // A listener the SDK refused is tried again at the next load; the SDK itself is loaded, so this call goes on.
    }
  }
  return api;
}

function buildClient({ createClient }: Sdk, view: ClientStorage): SupabaseClient {
  return createClient(deps.settings.url, deps.settings.publishableKey, {
    auth: {
      storageKey: SESSION_STORAGE_KEY,
      storage: view.adapter,
      persistSession: true,
      autoRefreshToken: true, // session refresh (WP-025): the SDK renews the access token before it expires
      detectSessionInUrl: false, // the email link's fragment is read once at load (launchLink, ADR-007 R-03)
      flowType: 'implicit',
    },
  });
}

async function sdkClient(): Promise<SupabaseClient> {
  const loaded = await loadSdk();
  if (!client) {
    const view = clientStorage();
    client = buildClient(loaded, view);
    clientView = view;
  }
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
  // Kept before the answer: an unconfirmed request may still send the email.
  keepRequestedEmail(email);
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
    if (session) forgetRequestedEmail();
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

const sameEmail = (one: string, other: string): boolean => one.trim().toLowerCase() === other.trim().toLowerCase();

// A store that throws keeps nothing, so a link then asks.
function keepRequestedEmail(email: string): void {
  try {
    deps.sessionStore.set(REQUESTED_EMAIL_KEY, email);
  } catch {
    // Nothing kept.
  }
}

function forgetRequestedEmail(): void {
  try {
    deps.sessionStore.remove(REQUESTED_EMAIL_KEY);
  } catch {
    // Nothing to remove.
  }
}

/** True when this device asked a code for the account's email and has not signed in or out since (ADR-050). */
function requestedHere(account: BackendSession): boolean {
  try {
    const requested = deps.sessionStore.get(REQUESTED_EMAIL_KEY);
    return requested !== null && sameEmail(requested, account.email);
  } catch {
    return false;
  }
}

/**
 * The session of a sign-in link that belongs to another account than the one stored on this device. It is held in
 * memory until the user answers (ADR-007 R-04): `linkedAccount` names it, `adoptLinkedAccount` or
 * `dismissLinkedAccount` answers. Until then, and without an answer, the stored session stays.
 */
let linked: { session: SdkSession; account: BackendSession } | null = null;

/** The link's adoption while it runs; null when none is. A refused link answers null (the stored session is used). */
let linkAdoption: Promise<Result<BackendSession | null, Transport> | null> | null = null;

async function adoptLink(
  api: SupabaseClient,
  link: { access_token: string; refresh_token: string },
): Promise<Result<BackendSession | null, Transport> | null> {
  const { data, error } = await api.auth.setSession(link);
  if (!error && data.session) {
    forgetRequestedEmail();
    return ok(toSession(data.session));
  }
  if (error && isTransportFailure(error)) return err({ kind: 'unconfirmed' });
  return null;
}

/**
 * The session a link stands for, asked of the server by a client of its own that keeps it in memory: nothing on this
 * device changes. Null when the server refuses the link.
 */
async function sessionOfLink(link: {
  access_token: string;
  refresh_token: string;
}): Promise<Result<SdkSession | null, Transport>> {
  const view = clientStorage();
  void view.detach(null);
  const probe = buildClient(await loadSdk(), view);
  dispose(probe); // it never speaks to another tab
  try {
    const { data, error } = await probe.auth.setSession(link);
    if (error && isTransportFailure(error)) return err({ kind: 'unconfirmed' });
    return ok(error ? null : data.session);
  } finally {
    dispose(probe); // again: an initialization that was still running starts the refresh timer when it ends
  }
}

/**
 * Takes the link: adopted at once when this device holds a session of the same account, or holds none and asked a code
 * for that email (ADR-050); otherwise held for the user's answer (ADR-007 R-04). Null: the stored session is used.
 */
async function takeLink(
  api: SupabaseClient,
  link: { access_token: string; refresh_token: string },
): Promise<Result<BackendSession | null, Transport> | null> {
  const stored = storedSession();
  const found = await sessionOfLink(link);
  if (!found.ok) return found;
  const account = toSession(found.value);
  if (!found.value || !account) return null;
  if (account.accountId !== stored?.accountId) {
    let held = false;
    if (stored) {
      // A stored session the server has ended is no session: the device check below decides.
      const { data, error } = await api.auth.getSession();
      held = Boolean(data.session) || Boolean(error && isTransportFailure(error));
    }
    if (held || !requestedHere(account)) {
      if (api === client) linked = { session: found.value, account };
      return null;
    }
  }
  if (api !== client) return null; // signed out meanwhile
  return adoptLink(api, found.value);
}

/** The account of a sign-in link that waits for the user's answer; null when there is none. */
export function linkedAccount(): BackendSession | null {
  return linked?.account ?? null;
}

/** The user keeps the account on this device: the link's session is forgotten. */
export function dismissLinkedAccount(): void {
  linked = null;
}

/** The user chose the link's account. Call it after `endSession`, which removes the other account from this device. */
export async function adoptLinkedAccount(): Promise<Result<BackendSession, AuthRefusal | Transport>> {
  const answered = linked;
  linked = null;
  if (!answered) return err({ kind: 'refused' });
  const api = await sdkOrNull();
  if (!api) return err({ kind: 'offline' });
  try {
    const adopted = await adoptLink(api, answered.session);
    if (!adopted) return err({ kind: 'code_invalid_or_expired' });
    if (!adopted.ok) return adopted;
    return adopted.value ? ok(adopted.value) : err({ kind: 'refused' });
  } catch {
    return err({ kind: 'unconfirmed' });
  }
}

/**
 * C-ID-03 transport: the session from an email sign-in link opened at launch, else the stored session, refreshed
 * silently when its access token has expired. A refused link falls back to the stored session; so does the link of
 * another account until the user answers (`linkedAccount`).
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
      const adopting = takeLink(api, link);
      linkAdoption = adopting;
      void adopting.finally(() => {
        if (linkAdoption === adopting) linkAdoption = null;
      });
    }
    if (linkAdoption) {
      const adopted = await linkAdoption;
      // A sign-out while this ran retired `api` (Task 881): what it answers is the leaver's session.
      if (api !== client) return ok(null);
      if (adopted) return adopted;
    }
    const { data, error } = await api.auth.getSession();
    if (api !== client) return ok(null);
    if (error) return isTransportFailure(error) ? err({ kind: 'unconfirmed' }) : ok(null);
    return ok(toSession(data.session));
  } catch {
    return err({ kind: 'unconfirmed' });
  }
}

/** The longest `endSession` waits for the SDK to finish with the session it was cut off with. */
export const SIGN_OUT_WAIT_MS = 5_000;

/**
 * Tells the other tabs, in the SDK's own message, that the session is gone. The retired client cannot be left to do it:
 * it may hang before it gets there, or get there after the next account has signed in (TH-019). Sent before the next
 * client exists, so this tab's next client never receives it.
 */
function announceSignOut(): void {
  try {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(SESSION_STORAGE_KEY);
    channel.postMessage({ event: 'SIGNED_OUT', session: null });
    channel.close();
  } catch {
    // No channel here: there is nobody to tell.
  }
}

/** Ends a retired client's timers, listeners and cross-tab channel. */
function dispose(api: SupabaseClient): void {
  try {
    void api.auth.dispose().catch(() => undefined);
  } catch {
    // Nothing to stop.
  }
}

/**
 * C-ID-04 transport: removes the session from this device first, then asks the server to revoke it (scope `local`:
 * this device's session only). Signing out never depends on the network (SCR-002 Offline state): the current client is
 * cut off from the device's storage and dropped, and its revocation goes on with a copy of the session in memory. It is
 * lost only if the app closes, or the server cannot be reached, before the request is answered.
 */
export async function endSession(): Promise<void> {
  if (!backendConfigured()) return;
  const session = deviceStorage.getItem(SESSION_STORAGE_KEY);
  let api = client;
  const view = clientView ?? clientStorage();
  client = null;
  clientView = null;
  linkAdoption = null;
  const localRemoved = view.detach(session);
  deviceStorage.removeItem(SESSION_STORAGE_KEY);
  forgetRequestedEmail();
  // Closed before the sign-out below starts: the retired client never speaks to, or hears, another tab again.
  if (api) dispose(api);
  announceSignOut();

  const revoked = (async () => {
    if (!api) {
      api = buildClient(await loadSdk(), view);
      dispose(api);
    }
    try {
      await api.auth.signOut({ scope: 'local' });
    } finally {
      dispose(api); // again: an initialization that was still running starts the refresh timer when it ends
    }
  })().catch(() => undefined); // a lost revocation request changes nothing on this device

  let timer: ReturnType<typeof setTimeout> | undefined;
  const waited = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, SIGN_OUT_WAIT_MS);
  });
  await Promise.race([revoked, localRemoved, waited]);
  clearTimeout(timer);
  // The listeners move to a new client now, not at the next request: they also report other tabs' changes.
  if (sessionListeners.size > 0) void sdkOrNull();
}

/**
 * Calls `notify` when the session ends without a sign-out from this app (refresh refused, revoked elsewhere) or
 * starts or changes. Returns the unsubscribe function.
 */
export function onSessionChange(notify: (session: BackendSession | null) => void): () => void {
  if (!backendConfigured()) return () => undefined;
  let registered: { api: SupabaseClient; unsubscribe: () => void } | null = null;
  let ended = false;
  const register = (api: SupabaseClient) => {
    if (ended || registered?.api === api) return;
    const moved = registered !== null;
    const { data } = api.auth.onAuthStateChange((event, session) => {
      // A client built after a sign-out starts with no session: that is not a session that ended.
      if (moved && event === 'INITIAL_SESSION' && !session) return;
      notify(toSession(session));
    });
    registered?.unsubscribe();
    registered = { api, unsubscribe: () => data.subscription.unsubscribe() };
  };
  // When this load fails, the listener waits for the next load that succeeds (any later call loads again).
  sessionListeners.add(register);
  void sdkOrNull().then((api) => {
    try {
      if (api) register(api);
    } catch {
      // Refused by the SDK: the listener is tried again at the next load.
    }
  });
  return () => {
    ended = true;
    sessionListeners.delete(register);
    registered?.unsubscribe();
  };
}

const isTransportFault = (status: number, code: string): boolean =>
  /^PGRST00[0-3]$/.test(code) || (status >= 500 && !/^[0-9A-Z]{5}$/.test(code));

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
    // A retired client's 401 is the leaver's, not the next account's: it must not end that session (Task 881).
    if (status === 401) return { kind: api === client ? 'unauthenticated' : 'unconfirmed' };
    // A server or connection fault that carries no SQLSTATE (PGRST000-003: the database could not be reached) is not an
    // answer about the command. Raised SQLSTATEs stay with the D-437 map.
    if (status === 0 || !error.code || isTransportFault(status, error.code)) return { kind: 'unconfirmed' };
    return { kind: 'sql_error', sqlstate: error.code };
  } catch {
    return { kind: 'unconfirmed' };
  }
}

/** The answer to one file upload. `refused`: the storage service said no (policy, type, size); nothing was stored. */
export type UploadOutcome = { kind: 'stored' } | { kind: 'refused' } | Unauthenticated | Transport;

/**
 * Uploads one file to a private bucket under the session's own rights (the storage policies decide, ADR-009). A file is
 * never overwritten, and a path that already holds one answers `stored`, so a retry with the same path is safe
 * (ADR-010): a caller must never use one path for two contents. Nothing is logged (QG-05).
 */
export async function uploadFile(
  bucket: string,
  path: string,
  body: Blob | ArrayBuffer,
  contentType: string,
): Promise<UploadOutcome> {
  if (!backendConfigured() || offline()) return { kind: 'offline' };
  const api = await sdkOrNull();
  if (!api) return { kind: 'offline' };
  try {
    // The storage client takes no abort signal: the race alone ends the wait (D-451).
    const answered = await withTimeout(() =>
      api.storage.from(bucket).upload(path, body, { contentType, upsert: false }),
    );
    if (answered.timedOut) return { kind: 'unconfirmed' };
    const { error } = answered.value;
    if (!error) return { kind: 'stored' };
    const { status, statusCode } = error as { status?: number; statusCode?: string };
    if (statusCode === '409' || status === 409) return { kind: 'stored' };
    if (status === 401) return { kind: api === client ? 'unauthenticated' : 'unconfirmed' };
    if (status === undefined || status === 0 || status >= 500) return { kind: 'unconfirmed' };
    return { kind: 'refused' };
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

/** One column of a server-side sort. */
export type Order = Readonly<{ column: string; ascending: boolean }>;

/**
 * A read of rows the database lets this session see (row-level security decides, ADR-009). `equals` narrows the
 * request to rows whose column equals the value (`column=eq.value`, G-026), or is one of a list (`column=in.(…)`); it
 * only asks for less, never for more than row-level security admits. `between` narrows a column to an inclusive range (`column=gte.from&column=lte.to`),
 * for a read over a span of civil dates; it too only asks for less. `order` sorts on the server, by several columns in
 * turn for a list. `after` starts behind one row of such an order (keyset paging): rows past `value` in `column`, or
 * equal to it and past `keyValue` in `key`; it too only asks for less. The read runs under the D-451 timeout
 * (`Unconfirmed` when no answer comes), and a read that reaches `MAX_ROWS` answers `Truncated`.
 */
export async function query<Row>(
  table: string,
  columns: string,
  equals: Readonly<Record<string, string | readonly string[]>> = {},
  between?: Readonly<{ column: string; from: string; to: string }>,
  order?: Order | readonly Order[],
  page?: Readonly<{ from: number; size: number }>,
  after?: Readonly<{ column: string; value: string; key: string; keyValue: string; ascending: boolean }>,
): Promise<Result<Row[], ReadFault>> {
  if (!backendConfigured() || offline()) return err<Offline>({ kind: 'offline' });
  const api = await sdkOrNull();
  if (!api) return err<Offline>({ kind: 'offline' });
  try {
    let request = api.from(table).select(columns);
    for (const [column, value] of Object.entries(equals)) {
      request = typeof value === 'string' ? request.eq(column, value) : request.in(column, value);
    }
    if (between) request = request.gte(between.column, between.from).lte(between.column, between.to);
    if (after) {
      const { column, key, ascending } = after;
      const past = ascending ? 'gt' : 'lt';
      // Quoted: a timestamp holds characters the filter syntax reserves.
      const [value, keyValue] = [JSON.stringify(after.value), JSON.stringify(after.keyValue)];
      request = request.or(`${column}.${past}.${value},and(${column}.eq.${value},${key}.${past}.${keyValue})`);
    }
    let ordered = request;
    for (const by of order ? [order].flat() : []) ordered = ordered.order(by.column, { ascending: by.ascending });
    const sorted = page ? ordered.range(page.from, page.from + page.size - 1) : ordered;
    const answered = await withTimeout((signal) => sorted.abortSignal(signal));
    if (answered.timedOut) return err({ kind: 'unconfirmed' });
    const { data, error, status } = answered.value;
    if (!error) {
      const rows = (data ?? []) as Row[];
      return rows.length >= MAX_ROWS ? err<Truncated>({ kind: 'truncated' }) : ok(rows);
    }
    if (status === 401) return err({ kind: api === client ? 'unauthenticated' : 'unconfirmed' });
    if (status === 0 || !error.code) return err({ kind: 'unconfirmed' });
    return err({ kind: 'sql_error', sqlstate: error.code });
  } catch {
    return err({ kind: 'unconfirmed' });
  }
}

/** Below `MAX_ROWS`, so a page is never cut by the server and never reads as `Truncated`. */
const PAGE_ROWS = 500;

/**
 * Every row of a list that may pass `MAX_ROWS`, read page by page under `query`'s rules. `key` is a unique column: the
 * pages are ordered by it, so no row is answered twice or left out between them. The first failed page fails the read.
 */
export async function queryAll<Row>(table: string, columns: string, key: string): Promise<Result<Row[], ReadFault>> {
  const all: Row[] = [];
  for (;;) {
    const page = await query<Row>(
      table,
      columns,
      {},
      undefined,
      { column: key, ascending: true },
      {
        from: all.length,
        size: PAGE_ROWS,
      },
    );
    if (!page.ok) return page;
    all.push(...page.value);
    if (page.value.length < PAGE_ROWS) return ok(all);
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
  clientView = null;
  launchLink = null;
  linkAdoption = null;
  linked = null;
  sessionListeners.clear();
}
