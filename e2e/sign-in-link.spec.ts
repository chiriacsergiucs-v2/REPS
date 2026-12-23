// ADR-007 R-04 (D-729 gap row) on the production build against the local stack: a sign-in link of another account asks
// before it replaces the stored session; "Anulează" keeps the account, "Schimbă contul" signs in to the other. The
// sign-in email carries a code only, so the link is built from the tokens of a second signed-in browser context.
import { expect, test, type Page } from '@playwright/test';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);

type Stored = { access_token: string; refresh_token: string; user: { email: string } };
const stored = (page: Page): Promise<Stored> =>
  page.evaluate(() => JSON.parse(localStorage.getItem('reps-auth') ?? 'null') as Stored);

test('R-04 a link of another account asks before switching', async ({ page, browser, baseURL }) => {
  const current = freshEmail('e2e-link-a');
  const other = freshEmail('e2e-link-b');
  await signIn(page, current);
  const second = await browser.newContext(baseURL ? { baseURL } : {});
  const otherPage = await second.newPage();
  await signIn(otherPage, other);
  const tokens = await stored(otherPage);
  await second.close();
  const link = `cont#access_token=${tokens.access_token}&refresh_token=${tokens.refresh_token}&type=magiclink`;
  const open = async () => {
    await page.goto('about:blank');
    await page.goto(link);
    return page.getByRole('alertdialog', { name: 'Schimbi contul?' });
  };

  const first = await open();
  await expect(first).toContainText(`Linkul din e-mail este pentru ${other}. Acum folosești contul ${current}.`);
  await first.getByRole('button', { name: 'Anulează' }).click();
  await expect(first).toBeHidden();
  expect((await stored(page)).user.email).toBe(current);

  const again = await open();
  await again.getByRole('button', { name: 'Schimbă contul' }).click();
  await expect(again).toBeHidden();
  await expect.poll(async () => (await stored(page))?.user.email).toBe(other);
});
