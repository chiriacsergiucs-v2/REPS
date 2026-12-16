// SCR-034 Confirm sharing change (screens.md; ui-tests.md §3): UIAC-SCR034-01 at 390 and 1280 px; the path of T-096
// (AC-F021-02): the dialog states the effect, focuses "Anulează", and cancelling sends nothing (F-002 Cancellation).
import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import { ALEX, connection, fakeConsent } from '../fakes/consent.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';

describe.each(WIDTHS)('SCR-034 at %i px', (width) => {
  test('UIAC-SCR034-01 T-096 "Alex nu va mai vedea antrenamentele tale." with focus on "Anulează"; cancel sends nothing', async () => {
    const consent = fakeConsent({ me: CLIENT.id });
    const pair = connection(CLIENT.id);
    consent.connections.push(pair);
    const { user } = renderApp({
      route: `/conexiuni/antrenor/${pair.relationshipId}`,
      width,
      account: CLIENT,
      data: { consent },
    });
    await user.click(await screen.findByRole('button', { name: t('sharing.revoke') }));
    const dialog = screen.getByRole('alertdialog', {
      name: t('sharing.confirmRevokeWorkouts', { trainer: ALEX.name }),
    });
    expect(dialog).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: t('action.cancel') }));
    await user.click(screen.getByRole('button', { name: t('action.cancel') }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(consent.calls.filter((c) => c.name === 'changeGrant')).toEqual([]);
  });
});
