// G-133 (D-472), found as a person finds it: at launch the import records of an account that is no longer signed in are
// deleted, the signed-in account's kept result of a resent import is offered again on SCR-050 until it has been seen on
// SCR-054, and seeing it removes the kept copy.
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { clearImportSession, type ImportSummary } from '../../../apps/web/src/domains/transfer/index.ts';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import type { AccountId, Uuid } from '../../../apps/web/src/shared/ids.ts';
import type { Instant } from '../../../apps/web/src/shared/time.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';

const stored = { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant };
const OTHER = 'aaaaaaaa-0000-4000-8000-0000000000aa' as AccountId;
const summary: ImportSummary = {
  batchId: 'bbbbbbbb-0000-4000-8000-000000000001' as Uuid,
  rowCount: 4,
  importedCount: 3,
  duplicateCount: 1,
  possibleDuplicateSkippedCount: 0,
  unresolvedCount: 0,
  needsConfirmationCount: 0,
  sessionIds: ['cccccccc-0000-4000-8000-000000000001' as Uuid],
  unresolvedLabels: [],
};

afterEach(() => clearImportSession());

describe.each(WIDTHS)('G-133 import records at launch, %i px', (width) => {
  test('a kept result is offered again after a relaunch; seeing it removes the kept copy', async () => {
    const transfer = fakeTransfer();
    transfer.sentImports.set(CLIENT.id, { accountId: CLIENT.id, summary });
    const { user } = renderApp({
      route: '/cont/import',
      width,
      account: 'restore',
      data: { identity: fakeIdentity({ stored }), transfer },
    });
    expect(await screen.findByText(t('import.sentResult'), { exact: false })).toBeTruthy();
    expect(transfer.sentImports.has(CLIENT.id)).toBe(true); // not removed by being offered
    await user.click(screen.getByRole('link', { name: t('import.sentResult.see') }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(transfer.sentImports.has(CLIENT.id)).toBe(true); // still kept while the screen is open
    cleanup(); // leaving SCR-054: seen
    await waitFor(() => expect(transfer.sentImports.has(CLIENT.id)).toBe(false));
  });

  test("another account's draft and kept result are deleted at launch; the signed-in account's are kept", async () => {
    const transfer = fakeTransfer();
    transfer.sentImports.set(OTHER, { accountId: OTHER, summary });
    transfer.sentImports.set(CLIENT.id, { accountId: CLIENT.id, summary });
    renderApp({ route: '/cont', width, account: 'restore', data: { identity: fakeIdentity({ stored }), transfer } });
    await waitFor(() => expect(transfer.purgeCalls).toEqual([CLIENT.id]));
    expect([...transfer.sentImports.keys()]).toEqual([CLIENT.id]);
  });

  test('with nobody signed in at launch every import record is deleted', async () => {
    const transfer = fakeTransfer();
    transfer.sentImports.set(OTHER, { accountId: OTHER, summary });
    renderApp({ route: '/', width, account: 'restore', data: { identity: fakeIdentity(), transfer } });
    await waitFor(() => expect(transfer.purgeCalls).toEqual([null]));
    expect(transfer.sentImports.size).toBe(0);
  });
});
