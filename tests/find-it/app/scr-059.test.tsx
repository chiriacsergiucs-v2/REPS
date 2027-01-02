// SCR-059 About (screens.md; ui-tests.md §3; WP-083, ADR-027): T-297 at 390 and 1280 px. UIAC-SCR059-01..02 (the
// account screen's links, UIAC-SCR002-05, are in scr-002.test.tsx). No VITE_CONTROLLER_* setting in this test build, so
// the controller's placeholders show, marked as such (D-491).
import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/identity.ts';

const appPath = () => `${window.location.pathname}${window.location.search}`;

describe.each(WIDTHS)('SCR-059 at %i px', (width) => {
  test('T-297 UIAC-SCR059-01 About shows the app, this build and the controller with placeholders marked', async () => {
    renderApp({ route: '/despre', width, account: CLIENT });
    expect(await screen.findByRole('heading', { level: 1, name: t('legal.about.title') })).toBeTruthy();
    expect(screen.getByText(t('legal.about.appName'), { selector: 'dd' })).toBeTruthy();
    expect(screen.getByText(t('legal.about.buildValue', { build: '0', sha: 'dev' }))).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: t('legal.about.controller') })).toBeTruthy();
    expect(screen.getByText(t('legal.placeholder', { value: 'REPS' }))).toBeTruthy();
    expect(screen.getByText(t('legal.placeholder', { value: '12344567' }))).toBeTruthy();
    expect(screen.getByText(t('legal.regComPending'))).toBeTruthy();
    expect(screen.queryByText(t('legal.contact'))).toBeNull();
    expectHeadingOutline();
  });

  test('T-297 UIAC-SCR059-02 the notice link on About opens SCR-058', async () => {
    const { user } = renderApp({ route: '/despre', width, account: CLIENT });
    await user.click(await screen.findByRole('link', { name: t('legal.privacyLink') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('legal.privacy.title') })).toBeTruthy();
    expect(appPath()).toBe('/confidentialitate');
  });
});
