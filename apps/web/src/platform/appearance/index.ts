// Appearance (Task 694, ADR-031): the light, dark or follow-system mode and the outline, glass or solid surface. Everyone chooses
// on their own device; the choice is kept on this device only and is never sent anywhere (ADR-031 point 7, Question 162).
// A device with no choice uses the admin defaults (`identity_app_settings`), cached here after the last read. `glassAllowed:
// false` and a device that asks for less transparency turn glass into solid (ADR-055). The result is written to the root element as
// `data-mode` (light or dark) and `data-surface` (outline, glass or solid); the design-system artifact defines the look.
import {
  ACCENTS,
  FALLBACK_DEFAULTS,
  MODES,
  SURFACES,
  parseAccentSettings,
  shownSurface,
  type Accent,
  type AppDefaults,
  type Mode,
  type Surface,
} from '@reps/shared/appearance';
import { parseDesignId, type DesignId } from '@reps/tokens/themes';
import { settingsStore } from '@reps/device';
import type { AccountId } from '@reps/shared/ids';

// The vocabulary lives in @reps/shared/appearance (ADR-032, Task 704b), so the identity data package reads it without
// importing the platform; it is re-exported here for the web app.
export { ACCENTS, FALLBACK_DEFAULTS, MODES, SURFACES };
export type { Accent, AppDefaults, Mode, Surface };

/** What this device chose; `null` means no choice, so the admin default applies. */
export type AppearanceChoice = { mode: Mode | null; surface: Surface | null; design?: DesignId };
/** What the screen shows. */
export type Resolved = { mode: 'light' | 'dark'; surface: Surface; design?: DesignId };
export type Environment = { systemDark: boolean; reducedTransparency: boolean };

export const CHOICE_KEY = 'reps-appearance';
export const DEFAULTS_KEY = 'reps-app-defaults';

const isMode = (v: unknown): v is Mode => v === 'system' || v === 'light' || v === 'dark';
const isSurface = (v: unknown): v is Surface => SURFACES.some((surface) => surface === v);

/** The effective appearance. Pure; the order is: admin lock, device choice, admin default. */
export function resolveAppearance(choice: AppearanceChoice, defaults: AppDefaults, env: Environment): Resolved {
  const mode = choice.mode ?? defaults.mode;
  const wanted = choice.surface ?? defaults.surface;
  return {
    mode: mode === 'system' ? (env.systemDark ? 'dark' : 'light') : mode,
    surface: shownSurface(wanted, !defaults.glassAllowed || env.reducedTransparency),
    ...(choice.design && choice.design !== 'reps' ? { design: choice.design } : {}),
  };
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const device = (): Store | null => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

function readJson(key: string, store: Store | null): Record<string, unknown> | null {
  try {
    const raw = store?.getItem(key);
    const value: unknown = raw ? JSON.parse(raw) : null;
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** A value that cannot be read counts as no choice; nothing is thrown (the app must always open). */
export function readChoice(store: Store | null = device()): AppearanceChoice {
  const raw = readJson(CHOICE_KEY, store);
  const design = parseDesignId(raw?.design);
  return {
    mode: isMode(raw?.mode) ? raw.mode : null,
    surface: isSurface(raw?.surface) ? raw.surface : null,
    ...(design && design !== 'reps' ? { design } : {}),
  };
}

export function saveChoice(choice: AppearanceChoice, store: Store | null = device()): void {
  try {
    store?.setItem(CHOICE_KEY, JSON.stringify(choice));
  } catch {
    // Storage full or blocked: the choice lasts until the page closes (applied already), nothing else to do.
  }
}

export function readDefaults(store: Store | null = device()): AppDefaults {
  const raw = readJson(DEFAULTS_KEY, store);
  return {
    mode: isMode(raw?.mode) ? raw.mode : FALLBACK_DEFAULTS.mode,
    surface: isSurface(raw?.surface) ? raw.surface : FALLBACK_DEFAULTS.surface,
    glassAllowed: typeof raw?.glassAllowed === 'boolean' ? raw.glassAllowed : FALLBACK_DEFAULTS.glassAllowed,
  };
}

export function saveDefaults(defaults: AppDefaults, store: Store | null = device()): void {
  try {
    store?.setItem(DEFAULTS_KEY, JSON.stringify(defaults));
  } catch {
    // As above.
  }
}

export function readEnvironment(win: Pick<Window, 'matchMedia'> = window): Environment {
  const asks = (query: string) => win.matchMedia?.(query).matches ?? false;
  return {
    systemDark: asks('(prefers-color-scheme: dark)'),
    // `prefers-reduced-transparency` is not in every browser; where it is missing the setting is simply not asked.
    reducedTransparency: asks('(prefers-reduced-transparency: reduce)'),
  };
}

/** The browser bar takes the page colour of the theme shown, read from the token stylesheet (audit N56). */
function paintBrowserBar(root: HTMLElement): void {
  const doc = root.ownerDocument;
  const colour = doc?.defaultView?.getComputedStyle(root).getPropertyValue('--surface-100').trim();
  if (!colour) return;
  for (const meta of doc.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', colour);
}

/** Writes the resolved appearance to the root element and returns it. */
export function applyAppearance(
  root: HTMLElement = document.documentElement,
  choice: AppearanceChoice = readChoice(),
  defaults: AppDefaults = readDefaults(),
  env: Environment = readEnvironment(),
): Resolved {
  const resolved = resolveAppearance(choice, defaults, env);
  root.dataset.mode = resolved.mode;
  root.dataset.surface = resolved.surface;
  if (resolved.design) root.dataset.theme = resolved.design;
  else delete root.dataset.theme;
  paintBrowserBar(root);
  // The accent names depend on the theme shown.
  for (const listener of accentListeners) listener();
  return resolved;
}

const accentListeners = new Set<() => void>();
let accentChanges = 0;

/**
 * The accent (Task 228, F-124) is shown through `data-accent` on the root element. `brand` is the design system's own
 * value and carries no attribute. The choice is kept per account in the device store (Task 229).
 */
export function applyAccent(accent: Accent, root: HTMLElement = document.documentElement): void {
  accentChanges += 1;
  if (accent === 'brand') delete root.dataset.accent;
  else root.dataset.accent = accent;
  for (const listener of accentListeners) listener();
}

export function readAccent(root: HTMLElement = document.documentElement): Accent {
  return ACCENTS.find((accent) => accent === root.dataset.accent) ?? 'brand';
}

/** Calls `onChange` after each applied accent; returns the stop function. */
export function watchAccent(onChange: () => void): () => void {
  accentListeners.add(onChange);
  return () => {
    accentListeners.delete(onChange);
  };
}

/**
 * Shows the account's stored accent, or `brand` when nobody is signed in or nothing readable is stored, so no account
 * inherits another's (Task 229). A choice made while the read runs wins. Returns the cancel function.
 */
export function restoreAccent(accountId: AccountId | null): () => void {
  applyAccent('brand');
  let live = true;
  const before = accentChanges;
  if (accountId) {
    void settingsStore.get<{ accountId: AccountId; accent: Accent }>(accountId, parseAccentSettings).then((found) => {
      if (live && accentChanges === before && found.ok && found.value) applyAccent(found.value.accent);
    });
  }
  return () => {
    live = false;
  };
}

/** Keeps the account's choice on this device. */
export function saveAccent(accountId: AccountId, accent: Accent): void {
  // Storage full or blocked: the choice lasts until the page closes (applied already), nothing else to do.
  void settingsStore.put({ accountId, accent });
}

/** Re-applies when the system colour scheme or transparency setting changes; returns the stop function. */
export function watchEnvironment(onChange: () => void, win: Pick<Window, 'matchMedia'> = window): () => void {
  const lists = ['(prefers-color-scheme: dark)', '(prefers-reduced-transparency: reduce)']
    .map((q) => win.matchMedia?.(q))
    .filter((l): l is MediaQueryList => Boolean(l));
  for (const l of lists) l.addEventListener('change', onChange);
  return () => {
    for (const l of lists) l.removeEventListener('change', onChange);
  };
}
