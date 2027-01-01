// SCR-032 Invitation (screens.md; ui-tests.md §3): UIAC-SCR032-01..07 at 390 and 1280 px with the in-memory consent and
// identity `data/` fakes (M-backend; the fake is the network layer, so its call log is what would have left the
// device). T-004 (AC-F001-04), T-084 (AC-F020-02), T-089 (AC-F020-07), T-090 (AC-F020-08), T-225 (the token never in a
// path, query, `next` or request URL; D-410), T-232 (AC-F020-09). The server side of acceptance is
// supabase/tests/consent_invitations.sql (T-006, T-008, T-092).
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { ALEX, connection, fakeConsent, invitation, TOKEN } from '../fakes/consent.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import { appPath, signIn } from './helpers.ts';
import '../modules/consent.ts';
import '../modules/home.ts';
import '../modules/identity.ts';

const withInvitation = () => fakeConsent({ invitations: [invitation()] });

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(WIDTHS)('SCR-032 at %i px', (width) => {
  test('UIAC-SCR032-01 T-084 T-232 the trainer name and identifier come before Accept, both boxes unticked, scope per category', async () => {
    renderApp({ route: `/invitatie#${TOKEN}`, width, account: CLIENT, data: { consent: withInvitation() } });
    const title = await screen.findByRole('heading', { level: 1, name: t('inv.title', { trainer: ALEX.name }) });
    const identity = screen.getByText(t('inv.identity', { trainer: ALEX.name, email: ALEX.email }));
    const accept = screen.getByRole('button', { name: t('inv.accept') });
    expect(title.compareDocumentPosition(accept) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(identity.compareDocumentPosition(accept) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const workouts = screen.getByRole('checkbox', { name: t('inv.shareWorkouts') }) as HTMLInputElement;
    const food = screen.getByRole('checkbox', { name: t('inv.shareFood') }) as HTMLInputElement;
    expect(workouts.checked).toBe(false);
    expect(food.checked).toBe(false);
    // T-232: each category states the scope in force (OPEN-304 provisional text), before Accept.
    const scope = t('inv.scope', { trainer: ALEX.name });
    expect(workouts.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getAllByText(scope)).toHaveLength(2);
    expect(screen.getByRole('group', { name: t('inv.nothingShared') })).toBeTruthy();
    expectHeadingOutline();
  });

  test('UIAC-SCR032-02 T-087 a replaced token shows "no longer valid" and no checkbox', async () => {
    const consent = fakeConsent({ invitations: [invitation({ status: 'replaced' })] });
    renderApp({ route: `/invitatie#${TOKEN}`, width, account: CLIENT, data: { consent } });
    expect(await screen.findByText(t('inv.noLongerValid'))).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByText(ALEX.email, { exact: false })).toBeNull();
  });

  test('P1-37 an unusable invitation offers another code: the held secret is dropped and a new one can be typed', async () => {
    const consent = fakeConsent({ invitations: [invitation({ status: 'replaced' })] });
    const { user } = renderApp({ route: `/invitatie#${TOKEN}`, width, account: CLIENT, data: { consent } });
    await user.click(await screen.findByRole('button', { name: t('inv.enterCode') }));
    expect(window.sessionStorage.getItem('reps.invitation')).toBeNull();
    const field = await screen.findByLabelText(t('code.label'));
    await user.type(field, 'ABCDE-FGHJK');
    expect((field as HTMLInputElement).value).toContain('ABCDE');
  });

  test('UIAC-SCR032-03 T-089 the trainer opening the own invitation finds the refusal and no Accept', async () => {
    const consent = fakeConsent({ me: ALEX.id, invitations: [invitation()] });
    renderApp({ route: `/invitatie#${TOKEN}`, width, account: { id: ALEX.id, email: ALEX.email }, data: { consent } });
    expect(await screen.findByText(t('inv.own'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('inv.accept') })).toBeNull();
  });

  test('UIAC-SCR032-04 T-006 accepting with nothing ticked sends both categories unshared and opens the journal', async () => {
    const consent = withInvitation();
    const { user } = renderApp({ route: `/invitatie#${TOKEN}`, width, account: CLIENT, data: { consent } });
    await user.click(await screen.findByRole('button', { name: t('inv.accept') }));
    await waitFor(() => expect(appPath()).toBe('/jurnal'));
    const sent = consent.calls.find((c) => c.name === 'acceptInvitation')?.args as {
      share: { workouts: boolean; nutrition: boolean };
    };
    expect(sent.share).toEqual({ workouts: false, nutrition: false });
    expect(consent.connections[0]?.grants.workouts.state).toBe('not_shared');
    expect(consent.connections[0]?.grants.nutrition.state).toBe('not_shared');
    // The SCR-010 banner note: "Conexiune cu Alex · Partajat: nimic" (shown by CMP-169, tests/ui/consent-banner).
    expect(window.sessionStorage.getItem('reps.invitation.accepted')).toContain('"workouts":"not_shared"');
    expect(window.sessionStorage.getItem('reps.invitation')).toBeNull();
  });

  test('UIAC-SCR032-05 T-004 T-225 signed out: no request before sign-in, the address bar drops the token, next is /invitatie; after sign-in the invitation shows', async () => {
    const consent = withInvitation();
    const { user } = renderApp({ route: `/invitatie#${TOKEN}`, width, account: null, data: { consent } });
    await waitFor(() => expect(appPath()).toBe(`/autentificare?next=${encodeURIComponent('/invitatie')}`));
    expect(window.location.hash).toBe('');
    expect(window.location.href).not.toContain(TOKEN);
    expect(consent.calls).toEqual([]);
    expect(screen.getByText(t('auth.invitationContext'))).toBeTruthy();
    await signIn(user);
    // AC-F001-04: the invitation screen of that token.
    expect(await screen.findByRole('heading', { level: 1, name: t('inv.title', { trainer: ALEX.name }) })).toBeTruthy();
    expect(appPath()).toBe('/invitatie');
    expect(consent.calls.map((c) => c.name)).toEqual(['previewInvitation']);
  });

  test('UIAC-SCR032-06 T-090 the whole flow shows no payment, price or purchase text', async () => {
    const { user } = renderApp({
      route: `/invitatie#${TOKEN}`,
      width,
      account: CLIENT,
      data: { consent: withInvitation() },
    });
    await screen.findByRole('button', { name: t('inv.accept') });
    const words = /plată|preț|cumpără/i;
    expect(document.body.textContent ?? '').not.toMatch(words);
    await user.click(screen.getByRole('checkbox', { name: t('inv.shareWorkouts') }));
    await user.click(screen.getByRole('button', { name: t('inv.accept') }));
    await waitFor(() => expect(appPath()).toBe('/jurnal'));
    expect(document.body.textContent ?? '').not.toMatch(words);
  });

  test('UIAC-SCR032-07 T-225 from the link through sign-in to acceptance, no URL, history entry or next carries the token', async () => {
    const urls: string[] = [];
    const record = (_s: unknown, _t: string, url?: string | URL | null) => {
      urls.push(String(url ?? ''));
    };
    const push = window.history.pushState.bind(window.history);
    const replace = window.history.replaceState.bind(window.history);
    vi.spyOn(window.history, 'pushState').mockImplementation((s, title, url) => {
      record(s, title, url);
      push(s, title, url);
    });
    vi.spyOn(window.history, 'replaceState').mockImplementation((s, title, url) => {
      record(s, title, url);
      replace(s, title, url);
    });
    const consent = withInvitation();
    const { user } = renderApp({ route: `/invitatie#${TOKEN}`, width, account: null, data: { consent } });
    await waitFor(() => expect(appPath()).toContain('/autentificare'));
    await signIn(user);
    await user.click(await screen.findByRole('checkbox', { name: t('inv.shareWorkouts') }));
    await user.click(screen.getByRole('button', { name: t('inv.accept') }));
    await waitFor(() => expect(appPath()).toBe('/jurnal'));
    // The first entry is the harness opening the link itself; every later address is token-free.
    expect(urls[0]).toContain(TOKEN);
    expect(urls.slice(1).filter((u) => u.includes(TOKEN))).toEqual([]);
    for (const u of urls.slice(1)) {
      const next = new URL(u, window.location.origin).searchParams.get('next');
      if (next !== null) expect(next).toBe('/invitatie');
    }
    // The secret travels only as a request body to the backend, never as a URL (the fake records every call).
    for (const call of consent.calls) expect(JSON.stringify(call.args)).not.toMatch(/https?:\/\/[^"]*Tk3n/);
    // The journal then reads the connections, for its trainer-access line.
    expect(consent.calls.map((c) => c.name)).toEqual(['previewInvitation', 'acceptInvitation', 'listMyConnections']);
  });

  test('SCR-032 decline sends nothing, clears the held secret and opens the journal (SM-1 row 7)', async () => {
    const consent = withInvitation();
    const { user } = renderApp({ route: `/invitatie#${TOKEN}`, width, account: CLIENT, data: { consent } });
    await user.click(await screen.findByRole('button', { name: t('inv.decline') }));
    await waitFor(() => expect(appPath()).toBe('/jurnal'));
    expect(consent.calls.map((c) => c.name)).toEqual(['previewInvitation', 'listMyConnections']);
    expect(window.sessionStorage.getItem('reps.invitation')).toBeNull();
    expect(consent.invitations[0]?.status).toBe('pending');
    // G-019: "Invitație refuzată" shows on SCR-010 itself, not on the route after it.
    expect(await screen.findByRole('heading', { level: 1, name: t('journal.title') })).toBeTruthy();
    expect(await screen.findByText(t('inv.declined'))).toBeTruthy();
  });

  test('SCR-032 T-008 an existing pair shows "already connected" with a link to its sharing screen', async () => {
    const consent = withInvitation();
    consent.connections.push(connection(CLIENT.id));
    renderApp({ route: `/invitatie#${TOKEN}`, width, account: CLIENT, data: { consent } });
    const alert = await screen.findByText(t('inv.alreadyConnected', { trainer: ALEX.name }));
    expect(alert).toBeTruthy();
    expect(await screen.findByRole('link', { name: t('sharing.title', { trainer: ALEX.name }) })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('inv.accept') })).toBeNull();
  });

  test('SCR-032 T-092 an accept with no answer offers a retry with the same operation id', async () => {
    const consent = withInvitation();
    consent.answer.set('acceptInvitation', { ok: false, error: { kind: 'unconfirmed' } });
    const { user } = renderApp({ route: `/invitatie#${TOKEN}`, width, account: CLIENT, data: { consent } });
    await user.click(await screen.findByRole('button', { name: t('inv.accept') }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText(t('state.unconfirmed'))).toBeTruthy();
    // The accept may have landed: nothing offers to decline it, and SCR-030 shows whether it did.
    expect(screen.queryByRole('button', { name: t('inv.decline') })).toBeNull();
    expect(within(screen.getByRole('main')).getByRole('link', { name: t('conn.title') })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(appPath()).toBe('/jurnal'));
    expect(consent.connections).toHaveLength(1);
  });
});
