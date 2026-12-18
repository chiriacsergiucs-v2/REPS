// Sign-in journey on the production build against the local stack (WP-026; ui-tests.md B2, UIJ-01): the browser part
// of T-002 (the session survives a reload, the app's relaunch) and of T-184 (sign-out ends the session on the device
// and a reload stays signed out). The code is read from the stack's mail catcher (M-mail). Needs a build made with the
// stack's public settings and REPS_MAILPIT_URL: CI S5 runs `node scripts/with-local-stack.mjs pnpm build` and
// `node scripts/with-local-stack.mjs pnpm test:e2e` after `supabase start`. Without a stack the journey is skipped,
// with the reason in the report.
import { expect, test, type Page } from '@playwright/test';

const MAILPIT = process.env.REPS_MAILPIT_URL ?? '';

test.skip(!MAILPIT, 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)');

async function codeFor(email: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const found = (await (
      await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    ).json()) as { messages: { ID: string }[] };
    const id = found.messages[0]?.ID;
    if (id) {
      const message = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { Text: string };
      const code = /\b(\d{6,10})\b/.exec(message.Text)?.[1];
      if (code) return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('no code email arrived in the mail catcher');
}

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('');
  await expect(page.getByRole('heading', { level: 1, name: 'Intră în cont sau creează unul' })).toBeVisible();
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByRole('button', { name: 'Trimite codul' }).click();
  await expect(page.getByText(`Am trimis un e-mail la ${email}.`, { exact: false })).toBeVisible();
  await page.getByLabel('Codul primit pe e-mail').fill(await codeFor(email));
  await page.getByRole('button', { name: 'Intră în cont' }).click();
  // SCR-057: a new account gives consent before the first journal use (WP-065).
  await expect(page.getByRole('heading', { level: 1, name: 'Acord pentru datele de sănătate' })).toBeVisible();
  await page.getByRole('button', { name: 'Sunt de acord' }).click();
  await expect(page).toHaveURL(/\/REPS\/jurnal$/);
}

test('T-002 T-184 sign in by emailed code at 390 px, survive a reload, sign out and stay signed out', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 800 });
  const email = `e2e-${Date.now().toString(36)}@example.test`;
  await signIn(page, email);

  // T-002: a reload is a relaunch; protected requests keep working without a new sign-in.
  await page.reload();
  await page.goto('cont');
  await expect(page.getByRole('heading', { level: 1, name: 'Cont' })).toBeVisible();
  await expect(page.getByText(`Cont: ${email}`)).toBeVisible();

  // T-184: sign-out ends the session on the device and opens sign-in; a reload stays signed out.
  await page.getByRole('button', { name: 'Ieși din cont' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Intră în cont sau creează unul' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('reps-auth'))).toBeNull();
  await page.goto('cont');
  await expect(page.getByRole('heading', { level: 1, name: 'Intră în cont sau creează unul' })).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
  expect(errors).toEqual([]);
});
