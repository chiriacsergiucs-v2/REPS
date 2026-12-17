// T-245, new-version half (D-428, WP-029; environments-and-operations.md §8): an installed client keeps the shell it
// cached, a redeployed build installs in the background, "O versiune nouă este gata." appears, and "Reîncarcă" serves
// the new sha. The worker caches the shell files only and never other responses (ADR-011).
// The "Update required" half needs platform_min_client_version() from the backend (WP-025) and is not here yet.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { startStaticHost, type StaticHost } from './support/static-host.ts';

function buildWithSha(sha: string): string {
  const dir = mkdtempSync(join(tmpdir(), `ritm-${sha}-`));
  execFileSync(
    'pnpm',
    ['--filter', '@ritm/web', 'exec', 'vite', 'build', '--outDir', dir, '--emptyOutDir', '--logLevel', 'error'],
    {
      env: { ...process.env, VITE_BUILD_SHA: sha },
      stdio: 'inherit',
    },
  );
  return dir;
}

let host: StaticHost;
let first: string;
let second: string;

test.beforeAll(() => {
  first = buildWithSha('sha-first');
  second = buildWithSha('sha-second');
});

test.afterAll(async () => {
  await host?.close();
});

test('T-245 a redeployed build is offered with "Reîncarcă" and served after it; only shell files are cached', async ({
  page,
}) => {
  host = await startStaticHost(first);
  await page.goto(`${host.url}jurnal`);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  expect(await page.locator('html').getAttribute('data-build')).toBe('sha-first');

  // Only the shell's own files are cached; a same-origin response that is not a shell file is never stored.
  await page.evaluate(() => fetch('/REPS/not-a-shell-file.json').catch(() => undefined));
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys();
    const urls = (
      await Promise.all(
        keys.map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)),
      )
    ).flat();
    return { keys, urls };
  });
  expect(cached.keys).toHaveLength(1);
  expect(cached.keys[0]).toMatch(/^ritm-shell-sha-first-/);
  expect(cached.urls).not.toContain('/REPS/not-a-shell-file.json');
  expect(cached.urls).toContain('/REPS/index.html');
  expect(cached.urls.every((u) => u.startsWith('/REPS/') && !u.endsWith('sw.js') && !u.endsWith('404.html'))).toBe(
    true,
  );

  // Redeploy: the host now serves the second build. The open client still runs the first one.
  host.setRoot(second);
  await page.reload();
  expect(await page.locator('html').getAttribute('data-build')).toBe('sha-first');
  await expect(page.getByText('O versiune nouă este gata.')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Reîncarcă' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-build', 'sha-second', { timeout: 15_000 });
  await expect(page.getByText('O versiune nouă este gata.')).toBeHidden();
});
