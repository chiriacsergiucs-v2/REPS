// T-244 browser half (S5; BR-019, D-427; G-013) on the production build against the local stack: a food save whose
// answer is lost after the server committed (the response is fetched, then the connection is reset: M-net) leaves its
// pending command in the real IndexedDB store; a real reload resends it at launch with the stored operation id, the
// store empties, and the day holds one entry. The S2 half (fake IndexedDB, fake transport) is
// tests/ui/platform/commands.test.ts. Without a stack the spec is skipped, with the reason in the report.
import { expect, test, type Page } from '@playwright/test';
import { dismissRecall } from './support/screen-checks.ts';
import { choose, freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);

const SAVE = '**/rest/v1/rpc/food_save_entry';

/** The pending commands in the device store `reps` (C-PL-04), read from the real IndexedDB of the page. */
function pendingIds(page: Page): Promise<string[]> {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve, reject) => {
        const open = indexedDB.open('reps');
        open.onerror = () => reject(new Error('the device store did not open'));
        open.onsuccess = () => {
          const db = open.result;
          const keys = db.transaction('pendingCommands', 'readonly').objectStore('pendingCommands').getAllKeys();
          keys.onsuccess = () => {
            db.close();
            resolve(keys.result.map(String));
          };
          keys.onerror = () => reject(new Error('the pending store could not be read'));
        };
      }),
  );
}

test('T-244 an unconfirmed food save survives a real reload: resent with its stored id, one entry on the day', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, freshEmail('e2e-pending'));
  await dismissRecall(page);
  await page.goto('mancare');
  await expect(page).toHaveURL(/\/REPS\/mancare\/\d{4}-\d{2}-\d{2}$/);
  const day = page.url();

  // The server commits the save; its answer never reaches the app.
  let committed = 0;
  await page.route(
    SAVE,
    async (route) => {
      const response = await route.fetch();
      committed = response.status();
      await route.abort('connectionreset');
    },
    { times: 1 },
  );
  const first = page.waitForRequest(SAVE);
  await page.getByRole('button', { name: 'Adaugă mâncare' }).click();
  await page.getByRole('link', { name: 'Introdu valorile de pe etichetă' }).click();
  await page.getByRole('textbox', { name: 'Valoarea energetică de pe etichetă' }).fill('60');
  await choose(page, 'Unitate', 'kcal');
  await choose(page, 'La ce se referă valoarea de pe etichetă', 'la 100 g');
  await page.getByRole('textbox', { name: 'Porția mâncată' }).fill('150');
  await page.getByRole('button', { name: 'Adaugă în jurnal' }).click();
  const sentId = ((await first).postDataJSON() as { p_operation_id: string }).p_operation_id;
  // SCR-012 save status: "Neconfirmat încă" with Retry (the pending command is kept).
  await expect(page.getByRole('status').filter({ hasText: 'Neconfirmat încă' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Încearcă din nou' })).toBeVisible();
  expect(committed).toBe(200);
  expect(await pendingIds(page)).toEqual([sentId]);

  // A real reload: at launch the stored command is resent with the same operation id and answered.
  const resent = page.waitForRequest(SAVE);
  const answered = page.waitForResponse(SAVE);
  await page.reload();
  expect(((await resent).postDataJSON() as { p_operation_id: string }).p_operation_id).toBe(sentId);
  expect((await answered).status()).toBe(200);
  await expect.poll(() => pendingIds(page)).toEqual([]);

  // The server kept one record (BR-019).
  await page.goto(day);
  await expect(page.getByText('Energie înregistrată 90 kcal · 1 intrare · acoperire neconfirmată')).toBeVisible();
  expect(errors).toEqual([]);
});
