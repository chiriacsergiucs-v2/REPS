// SCR-041 Pending invitations, "Invită un client" link to SCR-040 under the list (Task 123; T-162..T-165, T-237) at
// 390 and 1280 px with the in-memory consent fake. Queries are by role and Romanian text.
import { screen, waitFor } from '@testing-library/react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { InviteLinkPanel } from '../../../apps/web/src/domains/consent/ui/InviteLinkPanel.tsx';
import { href } from '../../../apps/web/src/app/router.tsx';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import { ALEX, fakeConsent, invitation } from '../fakes/consent.ts';
import { expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/consent.ts';

const TRAINER = { id: ALEX.id, email: ALEX.email };
const EXPIRED_AT = '2026-12-07T09:00:00.000Z' as Instant;
const VALID_AT = '2026-12-12T09:00:00.000Z' as Instant;

describe.each(WIDTHS)('SCR-041 invite link at %i px', (width) => {
  test('the link is present with an empty list and opens SCR-040', async () => {
    const { user } = renderApp({
      route: '/conexiuni/invitatii',
      width,
      account: TRAINER,
      data: { consent: fakeConsent({ me: TRAINER.id }) },
    });
    expect(await screen.findByText(t('pending.empty'))).toBeTruthy();
    const link = screen.getByRole('link', { name: t('conn.invite') });
    expect(link.getAttribute('href')).toBe(href('/conexiuni/invita'));
    await user.click(link);
    await waitFor(() => expect(window.location.pathname).toContain('/conexiuni/invita'));
    expect(await screen.findByRole('heading', { level: 1, name: t('invite.title') })).toBeTruthy();
  });

  test('the link stays under a non-empty list, with the Valabilă/Expirată tags and no accepted row', async () => {
    const consent = fakeConsent({
      me: TRAINER.id,
      invitations: [
        invitation({ label: 'Ana – luni/joi', expiresAt: VALID_AT }),
        invitation({ label: 'Bogdan', expiresAt: EXPIRED_AT }),
        invitation({ label: 'Corina', status: 'accepted' }),
      ],
    });
    renderApp({ route: '/conexiuni/invitatii', width, account: TRAINER, data: { consent } });
    expect(await screen.findByRole('heading', { level: 2, name: 'Ana – luni/joi' })).toBeTruthy();
    expect(screen.getByText(t('pending.valid'))).toBeTruthy();
    expect(screen.getByText(t('pending.expired'))).toBeTruthy();
    expect(screen.queryByText('Corina')).toBeNull();
    const link = screen.getByRole('link', { name: t('conn.invite') });
    expect(link.getAttribute('href')).toBe(href('/conexiuni/invita'));
    const lastItem = screen.getAllByRole('listitem').at(-1) as HTMLElement;
    expect(lastItem.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expectHeadingOutline();
  });
});

describe('invite link copy', () => {
  test('a copy the browser refuses is said on screen', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    render(<InviteLinkPanel token="t" code="ABCD2345" appRoot="https://x.test/REPS" invitationPath="/invitatie" />);
    await user.click(screen.getByRole('button', { name: t('invite.copyLink') }));
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', t('invite.copyFailed'));
  });
});
