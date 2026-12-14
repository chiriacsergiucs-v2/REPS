// WS-16 bulk planning in the Workspace list on the configured build (port 4175) (WS-T-16, WS-T-16-01 to WS-T-16-04,
// browser half). The backend origin is answered by a typed synthetic fixture that follows the planning mutation
// contract (20261213121500_workspace_private_planning.sql: revision check, field merge, operation receipts) for this
// test only; it has no authority and proves the dashboard's behaviour, not a live backend (G-117). Written for G-124:
// browser E2E is paused in CI and this spec was not run in the WS-16 pull request.
import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const app = 'http://localhost:4175/RitM/dashboard/plan/';
const api = 'http://127.0.0.1:54399';
const subject = '00000000-0000-4000-8000-0000000000d3';
const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64({ sub: subject, role: 'authenticated', exp: 4102444800 })}.synthetic`;
type Row = {
  key: string;
  revision: number;
  priority: string | null;
  outcome: string | null;
  rationale: string | null;
  note: string | null;
  updatedAt: string;
};
type Snapshot = { revision: string; items: { key: string; sourceId: string; kind: string }[] };

function fixture(revision: string) {
  const state = {
    rows: new Map<string, Row>(),
    receipts: new Map<string, { digest: string; body: unknown }>(),
    planningRevision: 0,
    dropAnswer: new Set<string>(),
    mutations: [] as Record<string, unknown>[],
  };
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
      if (!path.startsWith('/rest/v1/rpc/')) return json(404, { message: 'not found' });
      const name = path.slice('/rest/v1/rpc/'.length);
      const args = request.postDataJSON() as Record<string, unknown>;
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
        state.mutations.push(args);
        const key = args.p_key as string;
        const operation = args.p_operation_id as string;
        const digest = JSON.stringify([key, args.p_expected_revision, args.p_patch]);
        const receipt = state.receipts.get(operation);
        if (receipt) {
          return receipt.digest === digest
            ? json(200, receipt.body)
            : json(400, { code: '22023', message: 'operation_conflict' });
        }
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
          revision: state.planningRevision,
          updatedAt: new Date().toISOString(),
        };
        state.rows.set(key, next);
        const body = { revision, planningRevision: state.planningRevision, item: next };
        state.receipts.set(operation, { digest, body });
        if (state.dropAnswer.delete(key)) return route.abort('connectionreset');
        return json(200, body);
      }
      return json(400, { code: '22023', message: 'invalid_request' });
    });
  }
  /** Another session's confirmed save. */
  function seed(key: string, priority: string) {
    state.planningRevision += 1;
    const row = state.rows.get(key);
    state.rows.set(key, {
      key,
      outcome: null,
      rationale: null,
      note: null,
      ...row,
      priority,
      revision: state.planningRevision,
      updatedAt: new Date().toISOString(),
    });
  }
  return { state, attach, seed };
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
  await expect(page.getByRole('region', { name: 'Bulk planning' })).toBeVisible();
}

const decisions = (snapshot: Snapshot) => snapshot.items.filter((item) => item.kind === 'decision').slice(0, 3);
const checkbox = (page: Page, sourceId: string) =>
  page.getByRole('checkbox', { name: `Select for bulk planning · ${sourceId}`, exact: true });

test('DP-04 WS-T-16 WS-T-16-01 WS-T-16-03 bulk priority with per-record results, retry and offline refusal', async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const snapshot = await published(page);
  const backend = fixture(snapshot.revision);
  await backend.attach(context);
  const [first, second, third] = decisions(snapshot);
  if (!first || !second || !third) throw new Error('fewer than three published decisions');
  backend.seed(first.key, 'low');
  await signIn(page, '/workspace?kind=decision');
  const panel = page.getByRole('region', { name: 'Bulk planning' });
  for (const item of [first, second, third]) await checkbox(page, item.sourceId).check();
  await expect(panel.getByText('Selected records · 3')).toBeVisible();
  // D-WS-39: row checkboxes and bulk controls keep a 44px target at the narrowest supported width.
  expect((await page.locator('.bulk-select').first().boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  for (const control of await panel.locator('button, select').all()) {
    expect((await control.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }

  // Another session changes the first record; the answer for the second is lost after it was applied.
  backend.seed(first.key, 'critical');
  backend.state.dropAnswer.add(second.key);
  await panel.getByRole('combobox', { name: 'New business priority' }).selectOption({ label: 'High' });
  await panel.getByRole('button', { name: 'Review bulk change' }).click();
  await expect(panel.getByRole('heading', { name: 'Confirm bulk change' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(panel.getByRole('status').first()).toHaveText('Confirmed 1 · conflicts 1 · failed 0 · unconfirmed 1');
  await expect(panel.getByRole('heading', { name: 'Bulk change results' })).toBeFocused();
  const results = panel.getByRole('list', { name: 'Bulk change results' });
  await expect(results.getByRole('listitem').filter({ hasText: first.sourceId })).toHaveText(
    `${first.sourceId} · Conflict: another session changed it · latest confirmed value · Critical`,
  );
  for (const call of backend.state.mutations) expect(Object.keys(call.p_patch as object)).toEqual(['priority']);

  const sent = backend.state.mutations.length;
  await panel.getByRole('button', { name: 'Retry unconfirmed records with the same operations' }).click();
  await expect(panel.getByRole('status').first()).toHaveText('Confirmed 2 · conflicts 1 · failed 0 · unconfirmed 0');
  const retried = backend.state.mutations.slice(sent);
  expect(retried).toEqual(backend.state.mutations.filter((call) => call.p_key === second.key).slice(0, 1));

  await panel.getByRole('button', { name: 'Dismiss results' }).click();
  // The browser reports offline without the `offline` event, which would make planning unavailable and hide the panel
  // before the refusal can be asked for; the store reads navigator.onLine at the moment of the action.
  await page.evaluate(() => Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }));
  const before = backend.state.mutations.length;
  await panel.getByRole('combobox', { name: 'New business priority' }).selectOption({ label: 'Clear (unassigned)' });
  await panel.getByRole('button', { name: 'Review bulk change' }).click();
  await panel.getByRole('button', { name: 'Apply to the selected records' }).click();
  await expect(panel.getByText('You are offline. Nothing was sent; bulk changes need a connection.')).toBeVisible();
  expect(backend.state.mutations.length).toBe(before);
  await context.close();
});

test('DP-04 WS-T-16-02 WS-T-16-04 hidden selection is disclosed and the selected confirmed records export', async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  const page = await context.newPage();
  const snapshot = await published(page);
  const backend = fixture(snapshot.revision);
  await backend.attach(context);
  const [first] = decisions(snapshot);
  if (!first) throw new Error('no published decision');
  backend.seed(first.key, 'high');
  await signIn(page, '/workspace?kind=decision');
  const panel = page.getByRole('region', { name: 'Bulk planning' });
  const count = snapshot.items.filter((item) => item.kind === 'decision').length;
  await panel.getByRole('button', { name: `Select all matching records (${count})` }).click();
  await page.goto(`${app}#/workspace?kind=task`);
  const hidden = panel.getByRole('group', { name: `Selected records not visible in the list · ${count}` });
  await expect(hidden.getByText(`Excluded by the current filters · ${count}`)).toBeVisible();
  await hidden.getByText('Show the hidden selected records').click();
  await expect(hidden.getByText(first.sourceId, { exact: true })).toBeVisible();
  await page.goto(`${app}#/workspace?kind=decision`);
  await expect(panel.getByRole('group', { name: /not visible in the list/ })).toHaveCount(0);

  const download = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Export selected confirmed records (1)' }).click();
  const file = await download;
  const value = JSON.parse(readFileSync(await file.path(), 'utf8')) as {
    records: { key: string; priority: string }[];
  };
  expect(value.records.map((record) => [record.key, record.priority])).toEqual([[first.key, 'high']]);
  await context.close();
});
