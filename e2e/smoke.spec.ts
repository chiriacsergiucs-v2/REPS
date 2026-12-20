// Browser smoke of the shell on the production build (ADR-017; ui-tests.md B3, B5, B8): phone and desktop widths in
// light and dark, no console error, no horizontal page scroll, a visible focus ring, the static-host fallback for
// deep links and an installable manifest.
import { expect, test, type ConsoleMessage } from '@playwright/test';
import { startStaticHost } from './support/static-host.ts';
import { pageBackground, TRANSPARENT } from './support/theme.ts';

const WIDTHS = [390, 1280] as const;
const THEMES = ['light', 'dark'] as const;

for (const width of WIDTHS) {
  for (const theme of THEMES) {
    test(`B5 shell at ${width} px, ${theme}: no console error, no horizontal scroll, focus visible`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('console', (m: ConsoleMessage) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(e.message));
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width, height: 800 });
      await page.goto('nu-exista');
      await expect(page.getByRole('heading', { level: 1, name: 'Pagina nu există.' })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Intră în cont' })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const background = await pageBackground(page);
      expect(background.token).not.toBe(TRANSPARENT);
      expect(background.actual).toBe(background.token);
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const style = getComputedStyle(el);
        return { text: el.textContent, outline: style.outlineStyle, width: style.outlineWidth };
      });
      expect(focus).toEqual({ text: 'Sari la conținut', outline: 'solid', width: '2px' });
      expect(errors).toEqual([]);
    });
  }
}

test('B3 a deep path such as /nu-exista loads the app through the GitHub Pages 404 fallback (RV4-006)', async ({
  page,
}) => {
  const host = await startStaticHost('apps/web/dist');
  try {
    const response = await page.goto(`${host.url}nu-exista`);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: 'Pagina nu există.' })).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/REPS/nu-exista');
  } finally {
    await host.close();
  }
});

test('B8 the manifest makes the app installable and opens on /jurnal', async ({ page, request }) => {
  await page.goto('');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBe('/REPS/manifest.webmanifest');
  const manifest = (await (await request.get(href ?? '')).json()) as Record<string, unknown> & {
    icons: Array<{ src: string; sizes: string; type: string }>;
  };
  expect(new URL(String(manifest.start_url), new URL(href ?? '', page.url())).pathname).toBe('/REPS/jurnal');
  expect(new URL(String(manifest.scope), new URL(href ?? '', page.url())).pathname).toBe('/REPS/');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const icon of manifest.icons) expect((await request.get(`/REPS/${icon.src}`)).ok()).toBe(true);
});
