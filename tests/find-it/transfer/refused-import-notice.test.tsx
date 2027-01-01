// SCR-050 (audit batch B011, P1-40): an import resent at launch and refused is said until the person closes the notice.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { clearImportSession, restoreSentImport } from '../../../apps/web/src/domains/transfer/index.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { renderTransfer, resetTransfer } from './transfer-render.tsx';
import '../modules/transfer.ts';

afterEach(async () => {
  await resetTransfer();
  clearImportSession();
});

describe.each(WIDTHS)('SCR-050 refused import at %i px', (width) => {
  test.each([
    ['rejected', 'import.rejected'],
    ['consent', 'consent.required'],
  ] as const)('%s: the notice stays until closed, then its record is removed', async (refused, key) => {
    const transfer = fakeTransfer();
    const kept = { accountId: CLIENT.id, refused };
    transfer.sentImports.set(CLIENT.id, kept);
    restoreSentImport(kept);
    const { user } = renderTransfer({ width, transfer });
    const notice = await screen.findByRole('alert');
    expect(notice.textContent).toContain(t(key));
    await user.click(screen.getByRole('button', { name: t('action.close') }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    await waitFor(() => expect(transfer.sentImports.has(CLIENT.id)).toBe(false));
  });
});
