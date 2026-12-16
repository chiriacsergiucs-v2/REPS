// Appearance (Task 694, ADR-031): the light, dark or follow-system mode and the glass or solid surface. Everyone chooses
// on their own device; the choice is kept on this device only and is never sent anywhere (ADR-031 point 7, Question 162).
// A device with no choice uses the admin defaults (`identity_app_settings`), cached here after the last read. `glassAllowed:
// false` and a device that asks for less transparency always give solid. The result is written to the root element as
// `data-mode` (light or dark) and `data-surface` (glass or solid); the design-system artifact defines the look.
export type Mode = 'system' | 'light' | 'dark';
export type Surface = 'glass' | 'solid';
export const MODES: ReadonlyArray<Mode> = ['system', 'light', 'dark'];
export const SURFACES: ReadonlyArray<Surface> = ['glass', 'solid'];

/** What this device chose; `null` means no choice, so the admin default applies. */
export type AppearanceChoice = { mode: Mode | null; surface: Surface | null };
/** The admin defaults and limit (`identity_app_settings`). */
export type AppDefaults = { mode: Mode; surface: Surface; glassAllowed: boolean };
/** What the screen shows. */
export type Resolved = { mode: 'light' | 'dark'; surface: Surface };
export type Environment = { systemDark: boolean; reducedTransparency: boolean };

/** Used before any read: ADR-031 point 7 ("system and glass"). */
export const FALLBACK_DEFAULTS: AppDefaults = { mode: 'system', surface: 'glass', glassAllowed: true };

export const CHOICE_KEY = 'ritm-appearance';
export const DEFAULTS_KEY = 'ritm-app-defaults';

const isMode = (v: unknown): v is Mode => v === 'system' || v === 'light' || v === 'dark';
const isSurface = (v: unknown): v is Surface => v === 'glass' || v === 'solid';

/** The effective appearance. Pure; the order is: admin lock, device choice, admin default. */
export function resolveAppearance(choice: AppearanceChoice, defaults: AppDefaults, env: Environment): Resolved {
  const mode = choice.mode ?? defaults.mode;
  const wanted = choice.surface ?? defaults.surface;
  return {
    mode: mode === 'system' ? (env.systemDark ? 'dark' : 'light') : mode,
    surface: !defaults.glassAllowed || env.reducedTransparency ? 'solid' : wanted,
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
  return { mode: isMode(raw?.mode) ? raw.mode : null, surface: isSurface(raw?.surface) ? raw.surface : null };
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
  return resolved;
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
