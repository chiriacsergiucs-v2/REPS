// Sign-in journey on the production build against the local stack (WP-026; ui-tests.md B2, UIJ-01): the browser part
// of T-002 (the session survives a reload, the app's relaunch) and of T-184 (sign-out ends the session on the device
// and a reload stays signed out). The code is read from the stack's mail catcher (M-mail). Needs a build made with the
// stack's public settings and REPS_MAILPIT_URL: CI S5 runs `node scripts/with-local-stack.mjs pnpm build` and
// `node scripts/with-local-stack.mjs pnpm test:e2e` after `supabase start`. Without a stack the journey is skipped,
// with the reason in the report.
import { expect, test } from '@playwright/test';
import { MAILPIT, signIn } from './support/stack.ts';

test.skip(!MAILPIT, 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)');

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
