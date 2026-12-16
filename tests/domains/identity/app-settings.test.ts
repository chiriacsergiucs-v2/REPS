// Task 694: toAppSettings maps `identity_app_settings` rows to the admin defaults and revisions; a missing or unknown row
// keeps the fallback; `glass_allowed` false is read. The backend door is replaced by a fake: no request leaves.
import { describe, expect, test, vi } from 'vitest';

vi.mock('../../../apps/web/src/platform/backend/index.ts', () => ({
  callFunction: vi.fn(),
  currentSession: vi.fn(),
  endSession: vi.fn(),
  onSessionChange: vi.fn(),
  query: vi.fn(),
  requestEmailCode: vi.fn(),
  storedSession: vi.fn(),
  verifyEmailCode: vi.fn(),
}));

const { toAppSettings } = await import('../../../apps/web/src/domains/identity/data/index.ts');

const row = (key: string, value: string, revision = 1) => ({ key, value, revision });
const FALLBACK = { mode: 'system', surface: 'glass', glassAllowed: true };

describe('toAppSettings', () => {
  test('maps the three rows to defaults and revisions', () => {
    expect(
      toAppSettings([
        row('default_mode', 'dark', 4),
        row('default_surface', 'solid', 2),
        row('glass_allowed', 'false', 7),
      ]),
    ).toEqual({
      defaults: { mode: 'dark', surface: 'solid', glassAllowed: false },
      revisions: { default_mode: 4, default_surface: 2, glass_allowed: 7 },
    });
  });

  test('no rows keeps the fallback and revision 1', () => {
    expect(toAppSettings([])).toEqual({
      defaults: FALLBACK,
      revisions: { default_mode: 1, default_surface: 1, glass_allowed: 1 },
    });
  });

  test('a missing row keeps the fallback for that setting only', () => {
    const settings = toAppSettings([row('default_mode', 'light', 3)]);
    expect(settings.defaults).toEqual({ ...FALLBACK, mode: 'light' });
    expect(settings.revisions).toEqual({ default_mode: 3, default_surface: 1, glass_allowed: 1 });
  });

  test('an unknown value or key keeps the fallback', () => {
    const settings = toAppSettings([
      row('default_mode', 'sepia', 5),
      row('default_surface', 'frosted'),
      row('glass_allowed', 'maybe'),
      row('something_else', 'dark', 9),
    ]);
    expect(settings.defaults).toEqual(FALLBACK);
    expect(settings.revisions).toEqual({ default_mode: 5, default_surface: 1, glass_allowed: 1 });
  });

  test('glass_allowed true is read as allowed', () => {
    expect(toAppSettings([row('glass_allowed', 'true', 2)]).defaults.glassAllowed).toBe(true);
  });
});
