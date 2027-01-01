// UI audit 2027-01-01, account, sign-in and connections: titled groups on Cont in a fixed order, the design row for admins
// only, the chosen accent written out, a product line on sign-in, the rows of Conexiuni on the card of their role, empty
// states that lead somewhere, one status on a valid invitation, and one titled card for each export.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import type { Instant } from '@reps/shared/time';
import { ok } from '@reps/shared/result';
import { coachingPlans } from '@reps/domain-coaching';
import { ALEX, connection, fakeConsent, invitation } from '../fakes/consent.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/identity.ts';
import '../modules/strength.ts';
import '../modules/coaching.ts';
import '../modules/consent.ts';
import '../modules/transfer.ts';

const stored = { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant };

afterEach(async () => {
  await resetStrength();
  vi.restoreAllMocks();
});

const follows = (first: Node, second: Node) =>
  Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe.each(WIDTHS)('Cont at %i px', (width) => {
  const open = () =>
    renderApp({ route: '/cont', width, account: CLIENT, data: { identity: fakeIdentity({ stored }) } });

  test('the groups are titled, in order, with "Despre" last and sign-out after it', async () => {
    open();
    const group = (key: 'data' | 'social' | 'health' | 'settings' | 'about') =>
      screen.findByRole('heading', { level: 2, name: t(`account.group.${key}`) });
    const appearance = await screen.findByRole('heading', { level: 2, name: t('account.appearance.title') });
    const [data, social, health, settings, about] = await Promise.all([
      group('data'),
      group('social'),
      group('health'),
      group('settings'),
      group('about'),
    ]);
    expect(follows(data, social)).toBe(true);
    expect(follows(social, health)).toBe(true);
    expect(follows(health, settings)).toBe(true);
    expect(follows(settings, appearance)).toBe(true);
    expect(follows(appearance, about)).toBe(true);
    expect(follows(about, screen.getByRole('button', { name: t('account.signOut') }))).toBe(true);
    const privacy = screen.getByRole('link', { name: t('legal.privacyLink') });
    expect(follows(about, privacy)).toBe(true);
  });

  test('a person who is not an admin has no design row', async () => {
    open();
    await screen.findByRole('link', { name: t('legal.aboutLink') });
    await waitFor(() => expect(screen.queryByRole('link', { name: t('account.design') })).toBeNull());
  });

  test('the chosen accent is written under the dots', async () => {
    const { user } = open();
    const dots = await screen.findByRole('radiogroup', { name: t('account.theme.accent') });
    const section = dots.closest('section') as HTMLElement;
    const written = (accent: string) => within(section).queryByText(accent, { selector: '.account__note' });
    expect(written(t('account.theme.accent.brand'))).toBeTruthy();
    await user.click(within(dots).getByRole('radio', { name: t('account.theme.accent.fresh') }));
    expect(written(t('account.theme.accent.fresh'))).toBeTruthy();
    delete document.documentElement.dataset.accent;
  });
});

describe.each(WIDTHS)('sign-in at %i px', (width) => {
  test('one line says what the product is', async () => {
    renderApp({ route: '/', width });
    expect(await screen.findByText(t('auth.product'))).toBeTruthy();
  });
});

describe.each(WIDTHS)('Conexiuni at %i px', (width) => {
  const card = async (title: string) =>
    (await screen.findByRole('heading', { level: 2, name: title })).closest('.card') as HTMLElement;

  test('what a trainer sent sits with the client rows, and what the trainer wrote with the trainer rows', async () => {
    const consent = fakeConsent();
    consent.connections.push(
      connection(CLIENT.id),
      connection(ALEX.id, { myPosition: 'trainer', trainerId: CLIENT.id, clientLabel: 'Ana' }),
    );
    renderApp({ route: '/conexiuni', width, account: CLIENT, data: { consent } });
    const received = await card(t('conn.fromTrainer'));
    expect(within(received).getByRole('link', { name: tS4('assigned.link') })).toBeTruthy();
    expect(within(received).queryByRole('link', { name: tS4('plans.link') })).toBeNull();
    const asTrainer = await card(t('conn.asTrainer'));
    expect(within(asTrainer).getByRole('link', { name: tS4('plans.link') })).toBeTruthy();
    expect(within(asTrainer).queryByRole('link', { name: tS4('assigned.link') })).toBeNull();
    expect(screen.getByRole('link', { name: t('conn.invite') }).className).toContain('btn--primary');
  });

  test('a valid invitation carries one status, without "În așteptare"', async () => {
    const consent = fakeConsent({ me: ALEX.id, invitations: [invitation()] });
    const trainer = { id: ALEX.id, email: ALEX.email };
    renderApp({ route: '/conexiuni/invitatii', width, account: trainer, data: { consent } });
    expect(await screen.findByText(t('pending.valid'))).toBeTruthy();
    expect(screen.queryByText(t('pending.status'))).toBeNull();
  });

  test('no assigned workout leads to the workouts', async () => {
    vi.spyOn(coachingPlans, 'listAssignedWorkouts').mockImplementation(async () => ok([]));
    renderApp({ route: '/conexiuni/antrenamente-primite', width, account: CLIENT });
    const link = await screen.findByRole('link', { name: tS4('assigned.emptyAction') });
    expect(link.getAttribute('href')).toContain('/antrenamente');
  });
});

describe.each(WIDTHS)('export at %i px', (width) => {
  test('the workout export has its own titled section', async () => {
    renderStrength({ route: '/cont/export', width, strength: fakeStrength() });
    const title = await screen.findByRole('heading', { level: 2, name: t('export.workouts.title') });
    const section = title.closest('section') as HTMLElement;
    expect(within(section).getByText(t('export.scope'))).toBeTruthy();
    expect(within(section).getByText(t('export.leaves'))).toBeTruthy();
  });
});
