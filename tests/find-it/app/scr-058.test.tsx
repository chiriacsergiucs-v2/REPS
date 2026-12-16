// SCR-058 Privacy notice (screens.md; ui-tests.md §3; WP-083, LEG-04, ADR-027): T-296 at 390 and 1280 px.
// UIAC-SCR058-01..03 (the link on the sign-in screen, UIAC-SCR001-06, is in scr-001.test.tsx). The controller's values
// are this test build's: no VITE_CONTROLLER_* setting, so the placeholders, marked as such (D-491).
import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';

const appPath = () => `${window.location.pathname}${window.location.search}`;

describe.each(WIDTHS)('SCR-058 at %i px', (width) => {
  test('T-296 UIAC-SCR058-01 signed out, the notice shows the controller with its placeholders marked', async () => {
    renderApp({ route: '/confidentialitate', width });
    expect(await screen.findByRole('heading', { level: 1, name: t('legal.privacy.title') })).toBeTruthy();
    expect(screen.getByText(t('legal.placeholder', { value: 'RitM' }))).toBeTruthy();
    expect(screen.getByText(t('legal.placeholder', { value: '12344567' }))).toBeTruthy();
    expect(screen.getByText(t('legal.regComPending'))).toBeTruthy();
    expect(screen.getByText(t('legal.contactPending'))).toBeTruthy();
    for (const label of ['legal.name', 'legal.cui', 'legal.regCom', 'legal.contact'] as const)
      expect(screen.getByText(t(label))).toBeTruthy();
    expectHeadingOutline();
  });

  test('T-296 UIAC-SCR058-02 the notice has its six sections and states retention until account deletion', async () => {
    renderApp({ route: '/confidentialitate', width, account: CLIENT });
    await screen.findByRole('heading', { level: 1, name: t('legal.privacy.title') });
    const sections = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(sections).toEqual([
      t('legal.controller.title'),
      t('legal.data.title'),
      t('legal.basis.title'),
      t('legal.recipients.title'),
      t('legal.retention.title'),
      t('legal.rights.title'),
    ]);
    expect(screen.getByText(t('legal.retention.body'))).toBeTruthy();
    expect(screen.getByText(t('legal.recipients.email'))).toBeTruthy();
    expect(screen.getByText(t('legal.rights.complaint'))).toBeTruthy();
    expectHeadingOutline();
  });

  test('T-296 UIAC-SCR058-03 "Înapoi" leads to Cont when signed in', async () => {
    const { user } = renderApp({ route: '/confidentialitate', width, account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t('action.back') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('account.title') })).toBeTruthy();
    expect(appPath()).toBe('/cont');
  });

  test('T-296 UIAC-SCR058-03 "Înapoi" leads to sign-in when signed out', async () => {
    const { user } = renderApp({ route: '/confidentialitate', width });
    await user.click(await screen.findByRole('button', { name: t('action.back') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    expect(appPath()).toBe('/autentificare');
  });
});
