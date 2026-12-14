// WS-15 saved views and synchronized density on the configured build (port 4175), two browser contexts standing in
// for two devices of the owner (WS-T-15, WS-T-15-01, WS-T-15-02, WS-T-15-03). The backend origin is answered by a
// typed synthetic fixture that follows the saved-view contract (20261214090000_workspace_saved_views.sql) for this
// test only; it has no authority and proves the dashboard's behaviour, not a live backend (G-117). Written for
// G-124: browser E2E is paused in CI and this spec was not run in the WS-15 pull request.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const app = 'http://localhost:4175/RitM/dashboard/plan/';
const api = 'http://127.0.0.1:54399';
const subject = '00000000-0000-4000-8000-0000000000d3';
const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64({ sub: subject, role: 'authenticated', exp: 4102444800 })}.synthetic`;
type View = Record<string, unknown> & { id: string; kind: string; name: string | null; revision: number };

function fixture() {
  const views = new Map<string, View>();
  async function attach(context: BrowserContext) {
    await context.route(`${api}/**`, async (route) => {
      const request = route.request();
      const headers = {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': '*',
        'access-control-allow-methods': 'GET, POST, OPTIONS',
        'content-type': 'application/json',
      };
      const json = (status: number, body: unknown) => route.fulfill({ status, headers, body: JSON.stringify(body) });
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      const path = new URL(request.url()).pathname;
      if (path === '/auth/v1/otp') return json(200, {});
      if (path === '/auth/v1/verify') {
        return json(200, {
          access_token: token,
          refresh_token: 'synthetic-refresh',
          token_type: 'bearer',
          expires_in: 3600,
          user: { id: subject, aud: 'authenticated', email: 'owner@example.test' },
        });
      }
      const name = path.slice('/rest/v1/rpc/'.length);
      const args = request.postDataJSON() as Record<string, unknown>;
      const now = new Date().toISOString();
      if (name === 'workspace_get_planning') {
        return json(200, {
          revision: args.p_source_sha,
          planningRevision: 0,
          asOf: now,
          items: [],
          reconciliationKeys: [],
        });
      }
      if (name === 'workspace_list_views') return json(200, { asOf: now, views: [...views.values()] });
      if (name === 'workspace_save_view') {
        const id = args.p_view_id as string;
        const body = args.p_view as Record<string, unknown> | null;
        const prior = views.get(id);
        if ((prior?.revision ?? 0) !== args.p_expected_revision) {
          return json(400, { code: '22023', message: 'stale_revision' });
        }
        const view: View = {
          name: null,
          queryVersion: null,
          query: null,
          ...body,
          id,
          kind: String(body?.kind ?? prior?.kind),
          revision: (prior?.revision ?? 0) + 1,
          deleted: false,
          updatedAt: now,
        } as View;
        if (body) views.set(id, view);
        else views.delete(id);
        return json(200, { view: { ...view, deleted: !body } });
      }
      return json(400, { code: '22023', message: 'invalid_request' });
    });
  }
  return { views, attach };
}

async function signIn(page: Page, path: string) {
  await page.goto(`${app}#${path}`);
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByRole('textbox', { name: 'Owner email' }).fill('owner@example.test');
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByRole('textbox', { name: 'Email code' }).fill('123456');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Saved views confirmed by the server.')).toBeVisible();
}

test('DP-04 WS-T-15 WS-T-15-01 WS-T-15-02 saved views and density restore on a second device', async ({ browser }) => {
  const backend = fixture();
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const laptop = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await backend.attach(phone);
  await backend.attach(laptop);
  const a = await phone.newPage();
  await signIn(a, '/workspace?kind=decision&sort=id%3Adesc&group=readiness&col=priority');
  const toolbar = a.getByRole('group', { name: 'Saved views' });
  await toolbar.getByRole('textbox', { name: 'New view name' }).fill('Decisions by readiness');
  await toolbar.getByRole('button', { name: 'Save as new view' }).click();
  await expect(toolbar.getByText('The server saved the view.')).toBeVisible();
  // Density is applied after the server confirms it, so the radio does not flip on click: click, then wait for the
  // confirmation below.
  await toolbar.getByRole('radio', { name: 'Compact' }).click();
  await expect(toolbar.getByText('The server saved the density for all your sessions.')).toBeVisible();
  // D-WS-39: the saved-view controls keep a 44px target at the narrowest supported width.
  for (const control of await toolbar.locator('button, select, input:not([type="radio"])').all()) {
    expect((await control.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }

  const b = await laptop.newPage();
  await signIn(b, '/workspace');
  await expect(b.locator('.workspace-layout')).toHaveAttribute('data-density', 'compact');
  const other = b.getByRole('group', { name: 'Saved views' });
  await other.getByRole('combobox', { name: 'Saved view' }).selectOption({ label: 'Decisions by readiness' });
  await other.getByRole('button', { name: 'Apply view' }).focus();
  await b.keyboard.press('Enter');
  await expect(b).toHaveURL(/#\/workspace\?kind=decision&sort=id%3Adesc&group=readiness&col=priority$/);
  await phone.close();
  await laptop.close();
});

test('DP-04 WS-T-15-03 a view with obsolete fields lists what it did not apply', async ({ browser }) => {
  const backend = fixture();
  backend.views.set('00000000-0000-4000-8000-0000000000f1', {
    id: '00000000-0000-4000-8000-0000000000f1',
    kind: 'view',
    name: 'Older layout',
    queryVersion: 1,
    query: { kind: ['task'], owner: ['someone'] },
    density: 'comfortable',
    preferences: {},
    revision: 1,
    deleted: false,
    updatedAt: new Date().toISOString(),
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await backend.attach(context);
  const page = await context.newPage();
  await signIn(page, '/workspace');
  const toolbar = page.getByRole('group', { name: 'Saved views' });
  await toolbar.getByRole('combobox', { name: 'Saved view' }).selectOption({ label: 'Older layout' });
  await expect(toolbar.getByRole('button', { name: 'Update with current filters' })).toBeDisabled();
  await toolbar.getByRole('button', { name: 'Apply view' }).click();
  await expect(page.getByRole('alert')).toContainText('owner = someone · unknown field');
  await expect(page).toHaveURL(/#\/workspace\?kind=task$/);
  await context.close();
});
