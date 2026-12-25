// Task 694 (ADR-031): resolveAppearance, readChoice and readDefaults. Admin lock and reduced transparency force solid; a
// device choice beats the admin default; Sistem follows the system scheme; unreadable or unknown stored values count as
// no choice. A fake store replaces device storage: nothing leaves the device.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import tokens from '../../packages/tokens/tokens.json';
import {
  CHOICE_KEY,
  DEFAULTS_KEY,
  FALLBACK_DEFAULTS,
  readChoice,
  readDefaults,
  resolveAppearance,
  type AppDefaults,
  type AppearanceChoice,
  type Environment,
} from '../../apps/web/src/platform/appearance/index.ts';

const NONE: AppearanceChoice = { mode: null, surface: null };
const ENV: Environment = { systemDark: false, reducedTransparency: false };
const DEFAULTS: AppDefaults = { mode: 'system', surface: 'glass', glassAllowed: true };
const storeOf = (items: Record<string, string>) => ({
  getItem: (key: string) => items[key] ?? null,
  setItem: () => undefined,
});

describe('resolveAppearance', () => {
  test('no choice uses the admin defaults; Sistem follows the system scheme', () => {
    expect(resolveAppearance(NONE, DEFAULTS, ENV)).toEqual({ mode: 'light', surface: 'glass' });
    expect(resolveAppearance(NONE, DEFAULTS, { ...ENV, systemDark: true })).toEqual({ mode: 'dark', surface: 'glass' });
    expect(resolveAppearance({ mode: 'system', surface: null }, DEFAULTS, { ...ENV, systemDark: true }).mode).toBe(
      'dark',
    );
  });

  test('a device choice beats the admin default, for mode and for surface', () => {
    const dark = { ...DEFAULTS, mode: 'dark' as const, surface: 'solid' as const };
    expect(resolveAppearance({ mode: 'light', surface: 'glass' }, dark, ENV)).toEqual({
      mode: 'light',
      surface: 'glass',
    });
    expect(resolveAppearance({ mode: 'dark', surface: null }, DEFAULTS, ENV).mode).toBe('dark');
    expect(resolveAppearance({ mode: 'light', surface: null }, DEFAULTS, { ...ENV, systemDark: true }).mode).toBe(
      'light',
    );
  });

  test('the admin lock (glassAllowed false) forces solid even over a device choice of glass', () => {
    const locked = { ...DEFAULTS, glassAllowed: false };
    expect(resolveAppearance({ mode: null, surface: 'glass' }, locked, ENV).surface).toBe('solid');
    expect(resolveAppearance(NONE, locked, ENV).surface).toBe('solid');
  });

  test('reduced transparency forces solid', () => {
    const env = { ...ENV, reducedTransparency: true };
    expect(resolveAppearance({ mode: null, surface: 'glass' }, DEFAULTS, env).surface).toBe('solid');
    expect(resolveAppearance(NONE, DEFAULTS, env).surface).toBe('solid');
  });

  test('a solid choice stays solid when glass is allowed', () => {
    expect(resolveAppearance({ mode: null, surface: 'solid' }, DEFAULTS, ENV).surface).toBe('solid');
  });
});

describe('readChoice', () => {
  test('reads a saved choice', () => {
    const store = storeOf({ [CHOICE_KEY]: JSON.stringify({ mode: 'dark', surface: 'solid' }) });
    expect(readChoice(store)).toEqual({ mode: 'dark', surface: 'solid' });
  });

  test('nothing stored, no store, unreadable or non-object values count as no choice', () => {
    expect(readChoice(storeOf({}))).toEqual(NONE);
    expect(readChoice(null)).toEqual(NONE);
    for (const raw of ['{not json', 'null', '"dark"', '42', '[]']) {
      expect(readChoice(storeOf({ [CHOICE_KEY]: raw })), raw).toEqual(NONE);
    }
  });

  test('an unknown value is no choice for that field only', () => {
    const store = storeOf({ [CHOICE_KEY]: JSON.stringify({ mode: 'sepia', surface: 'solid' }) });
    expect(readChoice(store)).toEqual({ mode: null, surface: 'solid' });
    expect(readChoice(storeOf({ [CHOICE_KEY]: JSON.stringify({ mode: 1, surface: true }) }))).toEqual(NONE);
  });

  test('a store that throws counts as no choice', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => undefined,
    };
    expect(readChoice(broken)).toEqual(NONE);
  });
});

describe('readDefaults', () => {
  test('reads the cached admin defaults', () => {
    const store = storeOf({ [DEFAULTS_KEY]: JSON.stringify({ mode: 'dark', surface: 'solid', glassAllowed: false }) });
    expect(readDefaults(store)).toEqual({ mode: 'dark', surface: 'solid', glassAllowed: false });
  });

  test('nothing, no store or junk gives the fallback (system and outline)', () => {
    expect(FALLBACK_DEFAULTS).toEqual({ mode: 'system', surface: 'outline', glassAllowed: true });
    expect(readDefaults(storeOf({}))).toEqual(FALLBACK_DEFAULTS);
    expect(readDefaults(null)).toEqual(FALLBACK_DEFAULTS);
    expect(readDefaults(storeOf({ [DEFAULTS_KEY]: '{oops' }))).toEqual(FALLBACK_DEFAULTS);
  });

  test('an unknown or mistyped field keeps the fallback for that field', () => {
    const raw = JSON.stringify({ mode: 'neon', surface: 'solid', glassAllowed: 'false' });
    expect(readDefaults(storeOf({ [DEFAULTS_KEY]: raw }))).toEqual({
      mode: 'system',
      surface: 'solid',
      glassAllowed: true,
    });
  });
});

// Audit N56: the two static files cannot read a CSS variable, so their colours are checked against the tokens.
describe('browser bar and install colours', () => {
  const page = tokens.color.tokens.find((token) => token.name === 'surface-100')?.value as Record<string, string>;
  const file = (path: string) => readFileSync(new URL(`../../apps/web/${path}`, import.meta.url), 'utf8');

  test('the manifest takes the default theme, dark outline', () => {
    const manifest = JSON.parse(file('public/manifest.webmanifest')) as Record<string, string>;
    expect(manifest.theme_color).toBe(page['dark-outline']);
    expect(manifest.background_color).toBe(page['dark-outline']);
  });

  test('index.html has one theme-color for light and one for dark', () => {
    const html = file('index.html');
    for (const mode of ['light', 'dark']) {
      expect(html).toContain(
        `<meta name="theme-color" media="(prefers-color-scheme: ${mode})" content="${page[`${mode}-outline`]}" />`,
      );
    }
  });
});
