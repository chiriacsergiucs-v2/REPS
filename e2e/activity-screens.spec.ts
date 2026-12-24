// Tasks 276 and 277 (D-729 gap rows): the activity import and imported-list screens at 320, 390 and 1280 px in light
// and dark, with a real FIT file (built here byte by byte) decoded in the browser and imported into the local stack.
import { expect, test } from '@playwright/test';
import { fitFile } from './support/fit.ts';
import { screenProblems } from './support/screen-checks.ts';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.use({ bypassCSP: true, viewport: { width: 390, height: 844 } });
test.skip(!MAILPIT, NEEDS_STACK);

const WIDTHS = [320, 390, 1280] as const;

test('276 277 the activity import steps and the imported list: no horizontal scroll, no axe violation', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(240_000);
  // Task 278, T-178: only the app and the configured backend origin are reached, for the whole run.
  const allowed = [baseURL ?? '', process.env.VITE_BACKEND_URL ?? ''].map((url) => new URL(url).host);
  const offOrigin: string[] = [];
  const check = (url: string) => {
    const { protocol, host } = new URL(url);
    if (/^(https?|wss?):$/.test(protocol) && !allowed.includes(host)) offOrigin.push(url);
  };
  page.context().on('request', (request) => check(request.url()));
  page.on('websocket', (socket) => check(socket.url()));
  await signIn(page, freshEmail('g276'));
  await page.goto('cont/activitati');
  await expect(page.getByRole('heading', { level: 1, name: 'Activități importate' })).toBeVisible();
  await expect(page.getByText('Nu ai activități importate încă.')).toBeVisible();
  const problems = await screenProblems(page, 'empty list', WIDTHS);

  await page.goto('cont/activitati/import');
  await expect(page.getByRole('heading', { level: 1, name: /^Import activitate din fișier/ })).toBeVisible();
  problems.push(...(await screenProblems(page, 'pick', WIDTHS)));
  await page
    .getByLabel('Alege fișierul de activitate (.fit)')
    .setInputFiles({ name: 'alergare.fit', mimeType: 'application/octet-stream', buffer: fitFile() });
  await expect(page.getByRole('table')).toBeVisible();
  problems.push(...(await screenProblems(page, 'preview', WIDTHS)));
  await page.getByRole('button', { name: 'Importă activitățile noi' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Import încheiat' })).toBeVisible();
  problems.push(...(await screenProblems(page, 'result', WIDTHS)));

  await page.goto('cont/activitati');
  await expect(page.getByRole('heading', { level: 2, name: 'Sursa preferată' })).toBeVisible();
  await expect(page.getByRole('table')).toBeVisible();
  problems.push(...(await screenProblems(page, 'list', WIDTHS)));
  expect(problems).toEqual([]);
  expect(offOrigin).toEqual([]);
});
