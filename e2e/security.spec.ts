// T-188 (TH-026, RISK-007; WP-071) browser half, S5 on the production build: a foreign page that frames the app gets the
// refusal, never the sign-in form, the journal or a consent control; the same URL at the top level opens the app. The
// in-app frame check is the default while OD-3 has not picked a header-capable host (ADR-018; the header half is G-080).
// The foreign page is served by a small server on 127.0.0.1 and another port, so the frame is cross-origin as an
// attacker's would be. (A page fulfilled by Playwright counts as a public origin, and Chromium's local network access
// checks then refuse to load the app from localhost in its frame at all, which would prove nothing about the app.)
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '@playwright/test';

let server: Server;
let target = '';
let foreign = '';

test.beforeAll(async () => {
  server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://x').searchParams.get('path') ?? '';
    res
      .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      .end(
        `<!doctype html><title>x</title><iframe title="framed" src="${target}${path}" width="390" height="700"></iframe>`,
      );
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  foreign = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

for (const path of ['', 'autentificare', 'invitatie', 'conexiuni']) {
  test(`T-188 /${path} inside a foreign frame shows only the refusal`, async ({ page, baseURL }) => {
    target = baseURL ?? '';
    expect(new URL(foreign).origin).not.toBe(new URL(target).origin);
    await page.goto(`${foreign}?path=${encodeURIComponent(path)}`);
    const frame = page.frameLocator('iframe[title="framed"]');
    await expect(
      frame.getByRole('heading', { level: 1, name: 'Reps nu se deschide în interiorul altei pagini.' }),
    ).toBeVisible();
    await expect(frame.getByRole('textbox')).toHaveCount(0);
    await expect(frame.getByRole('button')).toHaveCount(0);
    await expect(frame.getByRole('link')).toHaveCount(0);
    await expect(frame.getByRole('navigation')).toHaveCount(0);
  });
}

test('T-188 control: the same build at the top level opens the sign-in form', async ({ page }) => {
  await page.goto('autentificare');
  await expect(page.getByRole('heading', { level: 1, name: 'Intră în cont sau creează unul' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Reps nu se deschide în interiorul altei pagini.' })).toHaveCount(0);
});
