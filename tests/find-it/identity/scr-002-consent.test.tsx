// SCR-002 health consent section (screens.md; ui-tests.md §3; WP-065, AC-F001-07, D-494): T-292 at 390 and 1280 px.
// UIAC-SCR002-03: "Retrage acordul" asks one confirmation, then shows the withdrawal date; UIAC-SCR002-04: after a
// withdrawal the journal stays readable with the withdrawn banner and its "Dă din nou acordul" link.
import { screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';

describe.each(WIDTHS)('SCR-002 consent at %i px', (width) => {
  test('UIAC-SCR002-03 "Retrage acordul" confirms once, withdraws and shows the date', async () => {
    const identity = fakeIdentity({ consent: 'given' });
    const { user } = renderApp({ route: '/cont', width, account: CLIENT, data: { identity } });
    expect(await screen.findByText(t('account.consent.given', { date: '1 decembrie 2026' }))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('account.consent.withdraw') }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(t('account.consent.withdrawBody'))).toBeTruthy();
    expect(identity.calls).not.toContain('withdrawHealthConsent');
    await user.click(within(dialog).getByRole('button', { name: t('account.consent.withdraw') }));
    expect(await screen.findByText(t('account.consent.withdrawn', { date: '8 decembrie 2026' }))).toBeTruthy();
    expect(identity.consents[0]?.withdrawnAt).not.toBeNull();
    expect(screen.getByRole('link', { name: t('consent.giveAgain') }).getAttribute('href')).toBe(href('/cont/acord'));
    expectHeadingOutline();
  });

  test('UIAC-SCR002-04 after a withdrawal the journal opens with the withdrawn banner', async () => {
    renderApp({ route: '/jurnal', width, account: CLIENT, data: { identity: fakeIdentity({ consent: 'withdrawn' }) } });
    expect(await screen.findByText(t('consent.withdrawnBanner'))).toBeTruthy();
    expect(await screen.findByRole('heading', { level: 1, name: t('journal.title') })).toBeTruthy();
    expect(screen.getByRole('link', { name: t('consent.giveAgain') }).getAttribute('href')).toBe(href('/cont/acord'));
  });
});
