// Audit N56: applyAppearance paints every theme-color meta with the page colour of the theme shown.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { applyAppearance, FALLBACK_DEFAULTS } from '../../../apps/web/src/platform/appearance/index.ts';

const env = { systemDark: false, reducedTransparency: false };
const choice = { mode: 'dark', surface: null } as const;

function metas(): HTMLMetaElement[] {
  return ['light', 'dark'].map((mode) => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.media = `(prefers-color-scheme: ${mode})`;
    meta.content = '#ffffff';
    document.head.append(meta);
    return meta;
  });
}

const pageColour = (value: string) =>
  vi
    .spyOn(window, 'getComputedStyle')
    .mockReturnValue({ getPropertyValue: (name: string) => (name === '--surface-100' ? value : '') } as never);

afterEach(() => {
  vi.restoreAllMocks();
  document.head.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.remove());
  delete document.documentElement.dataset.mode;
  delete document.documentElement.dataset.surface;
});

describe('browser bar colour', () => {
  test('both theme-color metas take the shown page colour, trimmed', () => {
    const found = metas();
    pageColour(' #101010 ');
    applyAppearance(document.documentElement, choice, FALLBACK_DEFAULTS, env);
    expect(found.map((meta) => meta.content)).toEqual(['#101010', '#101010']);
  });

  test('without a page colour the metas are left as they are', () => {
    const found = metas();
    pageColour('');
    applyAppearance(document.documentElement, choice, FALLBACK_DEFAULTS, env);
    expect(found.map((meta) => meta.content)).toEqual(['#ffffff', '#ffffff']);
  });
});
