// The local stack for browser specs (CI S5, scripts/with-local-stack.mjs): the mail catcher URL (M-mail), the code from
// the sign-in email, and sign-in by emailed code with the pointer. Specs skip without REPS_MAILPIT_URL.
import { expect, type Page } from '@playwright/test';

export const MAILPIT = process.env.REPS_MAILPIT_URL ?? '';
export const NEEDS_STACK = 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)';

/** The newest sign-in code sent to `email`, read from the mail catcher. */
export async function codeFor(email: string): Promise<string> {
  for (let attempt = 0; attempt < 75; attempt += 1) {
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

/** Signs in from the sign-in screen already shown on `page` (SCR-001). */
export async function signInHere(page: Page, email: string): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: 'Intră în cont sau creează unul' })).toBeVisible();
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByRole('button', { name: 'Trimite codul' }).click();
  await expect(page.getByText(`Am trimis un e-mail la ${email}.`, { exact: false })).toBeVisible();
  await page.getByLabel('Codul primit pe e-mail').fill(await codeFor(email));
  await page.getByRole('button', { name: 'Intră în cont' }).click();
}

/** The first-run walkthrough a new account meets after its consent (Task 480, PF-087). */
export const walkthrough = (page: Page) => page.getByRole('dialog', { name: 'Bine ai venit în Reps' });

/** Waits for the command that records the walkthrough as seen, so a following page load does not show it again. */
export const walkthroughMarked = (page: Page) =>
  page.waitForResponse((r) => r.url().includes('identity_mark_onboarding_seen') && r.ok());

/** What to do with the walkthrough: `skip` closes it, `keep` leaves it open for the spec that checks it. */
export type Walkthrough = 'skip' | 'keep';

/**
 * SCR-057 (WP-065, AC-F001-05): a new account meets the consent step before the first journal use; this agrees and
 * ends where the step was opened from (`next`), with the first-run walkthrough closed.
 */
export async function giveConsent(page: Page, then: Walkthrough = 'skip'): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: 'Acord pentru datele de sănătate' })).toBeVisible();
  await page.getByRole('button', { name: 'Sunt de acord' }).click();
  if (then === 'keep') return;
  const marked = walkthroughMarked(page);
  await walkthrough(page).getByRole('button', { name: 'Sari peste' }).click();
  await marked;
  await expect(walkthrough(page)).toHaveCount(0);
}

/** Opens the app and signs in, giving consent at the step a new account meets; ends on the journal (SCR-010). */
export async function signIn(page: Page, email: string, then: Walkthrough = 'skip'): Promise<void> {
  await page.goto('');
  await signInHere(page, email);
  await giveConsent(page, then);
  await expect(page).toHaveURL(/\/REPS\/jurnal$/);
}

/** A fresh address per run, so specs never share an account. */
export const freshEmail = (prefix: string): string => `${prefix}-${Date.now().toString(36)}@example.test`;

/** CMP-016 draws its own control over the native radio: press the visible option text. */
export async function choose(page: Page, group: string, option: string): Promise<void> {
  await page.getByRole('radiogroup', { name: group, exact: true }).getByText(option, { exact: true }).click();
}
