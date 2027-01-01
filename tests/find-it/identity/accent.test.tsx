// Accent colour choice on SCR-002 (Task 228, F-124; copy and dots from the UI-173 drawing, SCR-097), at 390 and 1280 px:
// found by role and Romanian name (T-191, T-216), applied to the root at once, kept across screens while the app is open
// and kept per account in the device store (Task 229).
import { act, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { applyAccent, applyAppearance } from '../../../apps/web/src/platform/appearance/index.ts';
import type { Instant } from '@reps/shared/time';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/identity.ts';

const stored = { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant };
const root = document.documentElement;

afterEach(() => {
  delete root.dataset.accent;
  delete root.dataset.theme;
});

describe.each(WIDTHS)('accent colour on SCR-002 at %i px', (width) => {
  const open = () =>
    renderApp({ route: '/cont', width, account: CLIENT, data: { identity: fakeIdentity({ stored }) } });
  const group = () => screen.findByRole('radiogroup', { name: t('account.theme.accent') });

  test('offers Albastru (the default), Indigo and Turcoaz under "Culoare de accent"', async () => {
    open();
    const radios = within(await group()).getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('aria-label'))).toEqual(['Albastru', 'Indigo', 'Turcoaz']);
    expect(screen.getByRole('heading', { level: 2, name: 'Culoare de accent' })).toBeTruthy();
    expect((screen.getByRole('radio', { name: 'Albastru' }) as HTMLInputElement).checked).toBe(true);
    expect(root.dataset.accent).toBeUndefined();
    expectHeadingOutline();
  });

  test('a choice applies at once, stores nothing, and Albastru returns to the design-system value', async () => {
    const before = JSON.stringify({ ...window.localStorage });
    const { user } = open();
    await group();
    await user.click(screen.getByRole('radio', { name: 'Indigo' }));
    expect(root.dataset.accent).toBe('accent');
    expect((screen.getByRole('radio', { name: 'Indigo' }) as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole('radio', { name: 'Turcoaz' }));
    expect(root.dataset.accent).toBe('fresh');
    expect(JSON.stringify({ ...window.localStorage })).toBe(before);
    await user.click(screen.getByRole('radio', { name: 'Albastru' }));
    expect(root.dataset.accent).toBeUndefined();
  });

  test('under Femeie the accents take her colour names', async () => {
    open();
    await group();
    act(() => {
      applyAppearance(root, { mode: null, surface: null, design: 'femeie' });
    });
    const names = () =>
      within(screen.getByRole('radiogroup', { name: t('account.theme.accent') }))
        .getAllByRole('radio')
        .map((r) => r.getAttribute('aria-label'));
    expect(names()).toEqual(['Roz', 'Violet', 'Verde']);
    act(() => {
      applyAppearance(root, { mode: null, surface: null, design: 'barbat' });
    });
    expect(names()).toEqual(['Albastru', 'Indigo', 'Turcoaz']);
  });

  test('the section shows the accent already applied to the page', async () => {
    open();
    await group();
    act(() => applyAccent('fresh'));
    expect((screen.getByRole('radio', { name: 'Turcoaz' }) as HTMLInputElement).checked).toBe(true);
  });
});
