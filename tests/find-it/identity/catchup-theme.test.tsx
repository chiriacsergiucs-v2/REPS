// Task 912 (design picker on SCR-002) and UI audit B3 (account order), web: a chosen theme sets data-theme, is applied
// again at the next launch and "Bărbat" removes it; reduced transparency turns the materials off; the settings sections
// sit between the account links and the sign-out.
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import { applyAppearance, readChoice, readDefaults } from '../../../apps/web/src/platform/appearance/index.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/identity.ts';

const stored = { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant };
const root = document.documentElement;

afterEach(() => {
  delete root.dataset.theme;
  delete root.dataset.mode;
  delete root.dataset.surface;
});

describe.each(WIDTHS)('SCR-002 theme at %i px', (width) => {
  const open = () =>
    renderApp({ route: '/cont', width, account: CLIENT, data: { identity: fakeIdentity({ stored }) } });
  const picker = () => screen.findByRole('radiogroup', { name: t('appearance.design') });

  test('a chosen theme sets data-theme, is applied again at launch, and "Bărbat" removes it', async () => {
    const { user } = open();
    const group = await picker();
    expect(root.dataset.theme).toBeUndefined();
    await user.click(within(group).getByRole('radio', { name: t('appearance.design.femeie') }));
    expect(root.dataset.theme).toBe('femeie');
    // A reload keeps the device storage and starts with a bare root; `main.tsx` applies the appearance again.
    delete root.dataset.theme;
    applyAppearance();
    expect(root.dataset.theme).toBe('femeie');
    await user.click(within(group).getByRole('radio', { name: t('appearance.design.barbat') }));
    expect(root.dataset.theme).toBeUndefined();
    delete root.dataset.theme;
    applyAppearance();
    expect(root.dataset.theme).toBeUndefined();
  });

  test('reduced transparency shows a chosen theme without glass', async () => {
    const { user } = open();
    await user.click(within(await picker()).getByRole('radio', { name: t('appearance.design.femeie') }));
    applyAppearance(root, readChoice(), readDefaults(), { systemDark: false, reducedTransparency: true });
    expect(root.dataset.theme).toBe('femeie');
    expect(root.dataset.surface).toBe('solid');
  });

  test('the settings come after the account line and before "Ieși din cont", which closes the screen', async () => {
    open();
    const group = await picker();
    const who = screen.getByText(t('account.signedInAs', { email: CLIENT.email }));
    const signOut = screen.getByRole('button', { name: t('account.signOut') });
    const follows = (first: Node, second: Node) =>
      Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(who, group)).toBe(true);
    for (const link of within(screen.getByRole('navigation', { name: t('account.title') })).getAllByRole('link'))
      expect(follows(link, group)).toBe(true);
    for (const heading of screen.getAllByRole('heading', { level: 2 })) expect(follows(heading, signOut)).toBe(true);
  });
});
