// DP-03 owner journeys on the configured build (port 4175). The planning backend origin is answered by a typed
// synthetic fixture that follows the planning API contract (WS-C-04, WS-C-05) for this test only. It has no
// authority: it proves the dashboard's behaviour, not a live backend, deployment or release (WS-AC-14-05 stays open).
import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const app = 'http://localhost:4175/RitM/dashboard/plan/';
const api = 'http://127.0.0.1:54399';
type Row = {
  key: string;
  revision: number;
  priority: string | null;
  outcome: string | null;
  rationale: string | null;
  note: string | null;
  updatedAt: string;
};
type Snapshot = {
  revision: string;
  items: { key: string; sourceId: string; kind: string }[];
  queue: { order: string; key: string }[];
};

const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64({ sub: '00000000-0000-4000-8000-0000000000d3', role: 'authenticated', exp: 4102444800 })}.synthetic`;

function fixture(revision: string) {
  const state = { rows: new Map<string, Row>(), planningRevision: 0, expired: false, rpc: [] as string[] };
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
          user: { id: '00000000-0000-4000-8000-0000000000d3', aud: 'authenticated', email: 'owner@example.test' },
        });
      }
      if (path === '/auth/v1/logout') return route.fulfill({ status: 204, headers });
      if (!path.startsWith('/rest/v1/rpc/')) return json(404, { message: 'not found' });
      const name = path.slice('/rest/v1/rpc/'.length);
      state.rpc.push(name);
      if (state.expired) return json(401, { code: 'PGRST301', message: 'JWT expired' });
      const args = request.postDataJSON() as Record<string, unknown>;
      // WS-15: the Workspace toolbar lists saved views; this journey saves none (saved-views.spec.ts covers them).
      if (name === 'workspace_list_views') return json(200, { asOf: new Date().toISOString(), views: [] });
      if (args.p_source_sha !== revision) return json(400, { code: '22023', message: 'stale_source' });
      if (name === 'workspace_get_planning') {
        const keys = args.p_keys as string[];
        return json(200, {
          revision,
          planningRevision: state.planningRevision,
          asOf: new Date().toISOString(),
          items: [...state.rows.values()].filter((row) => keys.includes(row.key)),
          reconciliationKeys: [],
        });
      }
      if (name === 'workspace_mutate_planning') {
        const key = args.p_key as string;
        const current = state.rows.get(key);
        if ((current?.revision ?? 0) !== args.p_expected_revision) {
          return json(400, { code: '22023', message: 'stale_revision' });
        }
        state.planningRevision += 1;
        const next: Row = {
          key,
          priority: null,
          outcome: null,
          rationale: null,
          note: null,
          ...current,
          ...(args.p_patch as Partial<Row>),
          revision: (current?.revision ?? 0) + 1,
          updatedAt: new Date().toISOString(),
        };
        state.rows.set(key, next);
        return json(200, { revision, planningRevision: state.planningRevision, item: next });
      }
      return json(400, { code: '22023', message: 'invalid_request' });
    });
  }
  return { state, attach };
}

async function published(page: Page): Promise<Snapshot> {
  const response = await page.request.get(`${app}data/workspace.json`);
  expect(response.ok()).toBe(true);
  return (await response.json()) as Snapshot;
}

async function signIn(page: Page, path: string) {
  await page.goto(`${app}#${path}`);
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByRole('textbox', { name: 'Owner email' }).fill('owner@example.test');
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByRole('textbox', { name: 'Email code' }).fill('123456');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Showing confirmed planning data.').first()).toBeVisible();
}

const firstDecision = (snapshot: Snapshot) => {
  const first = [...snapshot.queue].sort((a, b) => Number(a.order) - Number(b.order))[0];
  if (!first) throw new Error('empty published queue');
  return first;
};

test('DP-03 WS-T-14 WS-T-14-01 WS-T-14-02 WS-T-10-01 WS-T-10-02 WS-T-10-03 WS-T-10-04 WS-T-11-01 WS-T-11-02 WS-T-13-01 WS-T-13-02 WS-T-13-03 WS-T-13-04 owner journey on the full dataset', async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  const snapshot = await published(page);
  const backend = fixture(snapshot.revision);
  await backend.attach(context);
  const github: string[] = [];
  page.on('request', (request) => {
    if (/github/i.test(new URL(request.url()).hostname)) github.push(request.url());
  });
  const first = firstDecision(snapshot);
  const sourceId = first.key.split(':')[1] ?? '';

  // WS-T-10-01: the inbox (the Decisions queue) starts at the first source queue position.
  await signIn(page, '/decizii');
  const queue = page.getByRole('main').locator('a[href^="#/decizii/"]');
  await expect(queue.first()).toHaveAttribute('href', `#/decizii/${first.order}`);
  // WS-T-14-01: the full dataset is loaded and the planning read covered every source key, in pages of 100.
  const reads = backend.state.rpc.filter((name) => name === 'workspace_get_planning').length;
  expect(reads).toBeGreaterThanOrEqual(Math.ceil(snapshot.items.length / 100));

  // WS-T-10-02 / 10-03: record a draft outcome with rationale and see the server-confirmed state.
  await page.goto(`${app}#/decizii/${first.order}`);
  const editor = page.getByRole('form', { name: 'Private planning' });
  const confirmed = editor.getByRole('group', { name: 'Server-confirmed state' });
  await expect(confirmed.getByText('The server holds no confirmed record for this item.')).toBeVisible();
  await editor.getByRole('combobox', { name: 'Draft outcome' }).selectOption('approve');
  await editor.getByRole('textbox', { name: 'Draft rationale' }).fill('Synthetic rationale for the journey');
  await expect(confirmed.getByText('Unsaved draft: these changes are not on the server yet.')).toBeVisible();
  await editor.getByRole('button', { name: 'Save planning' }).click();
  await expect(confirmed.getByText(/^Confirmed revision 1 ·/)).toBeVisible();
  await expect(confirmed.getByText('Confirmed outcome · Approve')).toBeVisible();
  await expect(
    confirmed.getByText('Governance · Confirmed by the owner, not recorded in the repository'),
  ).toBeVisible();
  await expect(
    confirmed.getByText('A planning outcome, even Approve, does not authorize implementation or change its status.'),
  ).toBeVisible();

  // WS-T-10-04: on the Workspace the same record is still not ready and keeps its authorization reason.
  await page.goto(`${app}#/workspace?item=${encodeURIComponent(first.key)}`);
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByRole('heading', { name: new RegExp(`^${sourceId} `) })).toBeFocused();
  const drawerEditor = drawer.getByRole('form', { name: 'Private planning' });
  await expect(drawerEditor.getByRole('combobox', { name: 'Draft outcome' })).toHaveValue('approve');
  await expect(drawer.getByText('Authorization · Unknown')).toBeVisible();
  await expect(drawer.getByText('Ready', { exact: true })).toHaveCount(0);

  // WS-T-11-01 / 11-02: priority and note saved here; the decision order does not move.
  await drawerEditor.getByRole('combobox', { name: 'Business priority' }).selectOption('low');
  await drawerEditor.getByRole('textbox', { name: 'Private note' }).fill('Synthetic private journey note');
  await drawerEditor.getByRole('button', { name: 'Save planning' }).click();
  await expect(drawerEditor.getByRole('group').getByText('Business priority · Low')).toBeVisible();
  await expect(drawerEditor.getByRole('group').getByText(/^Confirmed revision 2 ·/)).toBeVisible();
  await page.keyboard.press('Escape');
  await page.goto(`${app}#/workspace?kind=decision`);
  await expect(page.getByRole('heading', { name: /^Matching records / })).toBeVisible();
  const ids = await page
    .getByRole('main')
    .locator('button.workspace-record > code')
    .evaluateAll((codes) => codes.map((code) => code.textContent ?? ''));
  // A low priority does not move the first queue position down the decision list.
  const decisionIds = new Set(
    snapshot.items.filter((entry) => entry.kind === 'decision').map((entry) => entry.sourceId),
  );
  const decisionRows = ids.filter((id) => decisionIds.has(id));
  expect(decisionRows.length).toBeGreaterThan(1);
  expect(decisionRows[0]).toBe(sourceId);
  await page.goto(`${app}#/decizii/${first.order}`);
  await expect(editor.getByRole('textbox', { name: 'Private note' })).toHaveValue('Synthetic private journey note');

  // WS-T-13-*: the export holds the confirmed record, pinned to the exact source SHA, without the note.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export confirmed planning' }).first().click();
  const file = await (await download).path();
  const exported = JSON.parse(readFileSync(file, 'utf8')) as {
    sourceSha: string;
    governance: { grantsAuthorization: boolean };
    records: { key: string; outcome: string; rationale: string; priority: string; governance: string }[];
  };
  expect(exported.sourceSha).toBe(snapshot.revision);
  expect(exported.governance.grantsAuthorization).toBe(false);
  expect(exported.records).toEqual([
    expect.objectContaining({
      key: first.key,
      outcome: 'approve',
      rationale: 'Synthetic rationale for the journey',
      priority: 'low',
      governance: 'owner-confirmed',
    }),
  ]);
  expect(readFileSync(file, 'utf8')).not.toContain('Synthetic private journey note');
  await expect(page.getByText(`Exported confirmed records 1 ·`, { exact: false })).toBeVisible();
  // WS-T-13-04: the only requests to the planning origin were reads and saves; nothing reached GitHub.
  // WS-15: signing in also reads the owner's saved views (workspace_list_views).
  expect(new Set(backend.state.rpc)).toEqual(
    new Set(['workspace_get_planning', 'workspace_mutate_planning', 'workspace_list_views']),
  );
  expect(github).toEqual([]);
  await context.close();
});

test('DP-03 WS-T-14-02 WS-T-11-02 two sessions conflict explicitly; offline and expired sessions refuse private saves', async ({
  browser,
}) => {
  const one = await browser.newContext({ viewport: { width: 390, height: 900 } });
  const two = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const a = await one.newPage();
  const snapshot = await published(a);
  const backend = fixture(snapshot.revision);
  await backend.attach(one);
  await backend.attach(two);
  const b = await two.newPage();
  const first = firstDecision(snapshot);
  await signIn(a, `/decizii/${first.order}`);
  await signIn(b, `/decizii/${first.order}`);
  const editorA = a.getByRole('form', { name: 'Private planning' });
  const editorB = b.getByRole('form', { name: 'Private planning' });

  await editorB.getByRole('textbox', { name: 'Private note' }).fill('Session B draft');
  await editorA.getByRole('textbox', { name: 'Private note' }).fill('Session A note');
  await editorA.getByRole('button', { name: 'Save planning' }).click();
  await expect(editorA.getByText(/^Confirmed revision 1 ·/)).toBeVisible();
  const saveB = editorB.getByRole('button', { name: 'Save planning' });
  if (await saveB.isEnabled()) await saveB.click();
  // Either the save is refused as stale or the newer revision is shown first: never a silent overwrite.
  await expect(
    b.getByText(/Another session saved a newer revision|Latest confirmed values for the fields you edited/).first(),
  ).toBeVisible();
  expect(backend.state.rows.get(first.key)?.note).toBe('Session A note');

  // Offline: the session refuses authoritative saves; back online, a refresh shows the confirmed value.
  await two.setOffline(true);
  await b.evaluate(() => window.dispatchEvent(new Event('offline')));
  await expect(b.getByText('You are offline. Private saves are unavailable.').first()).toBeVisible();
  await expect(editorB).toHaveCount(0);
  await two.setOffline(false);
  await b.getByRole('button', { name: 'Refresh planning' }).click();
  await expect(editorB.getByRole('textbox', { name: 'Private note' })).toHaveValue('Session A note');

  // Expired session: the server denies, and no private values stay on screen.
  backend.state.expired = true;
  await b.getByRole('button', { name: 'Refresh planning' }).click();
  await expect(b.getByText('This session has no planning access.').first()).toBeVisible();
  await expect(editorB).toHaveCount(0);
  await expect(b.getByText('Session A note')).toHaveCount(0);
  await one.close();
  await two.close();
});

test('DP-03 WS-T-14-04 WS-T-UI-01 planning reflows at six widths in both themes and languages, with keyboard focus and status', async ({
  browser,
}) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const snapshot = await published(page);
  const backend = fixture(snapshot.revision);
  await backend.attach(context);
  const first = firstDecision(snapshot);
  await signIn(page, '/workspace');
  await page.goto(`${app}#/workspace?item=${encodeURIComponent(first.key)}`);
  const drawer = page.getByRole('dialog');
  const theme = page.locator('html');
  for (const lang of ['en', 'ro'] as const) {
    // The header sits behind the modal drawer, so its controls are pressed through the page script.
    if (lang === 'ro')
      await page
        .getByRole('button', { name: 'Schimbă în română' })
        .evaluate((button: HTMLButtonElement) => button.click());
    const name = lang === 'en' ? 'Private planning' : 'Planificare privată';
    for (let pass = 0; pass < 2; pass += 1) {
      for (const width of [320, 390, 768, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await expect(drawer.getByRole('form', { name })).toBeVisible();
        expect(await drawer.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(width);
        expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(width);
        // D-WS-39: every planning control in the drawer keeps a 44px target.
        const short = await drawer
          .locator('form select, form textarea, form button')
          .evaluateAll((controls) => controls.filter((control) => control.getBoundingClientRect().height < 44).length);
        expect(short).toBe(0);
      }
      // Both themes, with the header control.
      const before = await theme.getAttribute('data-theme');
      await page.evaluate(() =>
        (document.querySelector('header .tools button[aria-label*=":"]') as HTMLButtonElement).click(),
      );
      await expect(theme).toHaveAttribute('data-theme', before === 'dark' ? 'light' : 'dark');
    }
  }
  // Keyboard: from the focused drawer heading, Tab reaches each planning control in order with a visible focus ring.
  await page.getByRole('button', { name: 'Switch to English' }).evaluate((button: HTMLButtonElement) => button.click());
  await page.goto(`${app}#/workspace?item=${encodeURIComponent(first.key)}`);
  await expect(drawer.getByRole('heading', { level: 2 })).toBeFocused();
  // A draft enables the two form buttons; then start again from the heading.
  await drawer.getByRole('combobox', { name: 'Draft outcome' }).selectOption('discuss');
  await drawer.getByRole('heading', { level: 2 }).focus();
  const reached: string[] = [];
  for (let step = 0; step < 12 && !reached.includes('Save planning'); step += 1) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      if (!element || !element.closest('form')) return null;
      const label = element.closest('label')?.firstChild?.textContent ?? element.textContent ?? '';
      return { label: label.trim(), outline: getComputedStyle(element).outlineStyle };
    });
    if (focused) {
      reached.push(focused.label);
      expect(focused.outline).not.toBe('none');
    }
  }
  expect(reached).toEqual([
    'Business priority',
    'Draft outcome',
    'Draft rationale',
    'Private note',
    'Use confirmed values',
    'Save planning',
  ]);
  await drawer.getByRole('button', { name: 'Save planning' }).focus();
  await page.keyboard.press('Enter');
  // Status is announced through a live status region, and focus moves to the confirmed state, not to the page.
  const state = drawer.getByRole('group', { name: 'Server-confirmed state' });
  await expect(state.getByText('Confirmed outcome · Discuss')).toBeVisible();
  await expect(drawer.getByRole('status').first()).toHaveText('Showing confirmed planning data.');
  await expect(state).toBeFocused();
  await context.close();
});

test('DP-03 WS-T-14-03 WS-T-REG-01 the six original pages work signed in, and the unconfigured Decisions page keeps local choices', async ({
  browser,
  page,
}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const signed = await context.newPage();
  const snapshot = await published(signed);
  const backend = fixture(snapshot.revision);
  await backend.attach(context);
  const errors: string[] = [];
  signed.on('pageerror', (error) => errors.push(error.message));
  await signIn(signed, '/decizii');
  const nav = signed.getByRole('navigation', { name: 'Sections' });
  for (const name of ['Competitors', 'Proposals', 'Roadmap', 'Decisions', 'Trust', 'Home', 'Workspace']) {
    const link = nav.getByRole('link', { name, exact: true });
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(signed.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  }
  expect(errors).toEqual([]);
  await context.close();

  // The public build has no planning backend: the original Decisions page still records choices in this browser.
  const first = firstDecision(snapshot);
  await page.goto(`./#/decizii/${first.order}`);
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.getByRole('form', { name: 'Private planning' })).toHaveCount(0);
  const approve = page.getByRole('group', { name: 'Your decision' }).getByRole('button', { name: 'Approve' });
  await approve.click();
  await expect(approve).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(
    page.getByRole('group', { name: 'Your decision' }).getByRole('button', { name: 'Approve' }),
  ).toHaveAttribute('aria-pressed', 'true');
});
