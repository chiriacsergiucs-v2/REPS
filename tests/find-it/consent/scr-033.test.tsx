// SCR-033 Sharing with a trainer (screens.md; ui-tests.md §3): UIAC-SCR033-01..04 at 390 and 1280 px. T-096
// (AC-F021-02: "Change requested" until the server confirms), T-098 (AC-F021-04: a failed change keeps the previous
// confirmed state). The server side of the revocation is T-094 in supabase/tests/consent_invitations.sql.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { ALEX, connection, fakeConsent, seedHistory } from '../fakes/consent.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/consent.ts';

function setup() {
  const consent = fakeConsent({ me: CLIENT.id });
  const pair = connection(CLIENT.id);
  consent.connections.push(pair);
  seedHistory(consent, pair);
  return { consent, route: `/conexiuni/antrenor/${pair.relationshipId}` };
}

const workoutsRow = () => screen.getByRole('group', { name: t('sharing.workouts') });

describe.each(WIDTHS)('SCR-033 at %i px', (width) => {
  test('UIAC-SCR033-01 T-096 a revoke sent and not yet answered reads "Modificare cerută", not "Nepartajat"', async () => {
    const { consent, route } = setup();
    let release: () => void = () => undefined;
    consent.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { user } = renderApp({ route, width, account: CLIENT, data: { consent } });
    expect(
      await screen.findByRole('heading', { level: 1, name: t('sharing.title', { trainer: ALEX.name }) }),
    ).toBeTruthy();
    expect(within(workoutsRow()).getByText(t('sharing.shared'))).toBeTruthy();
    await user.click(within(workoutsRow()).getByRole('button', { name: t('sharing.revoke') }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('sharing.revoke') }));
    expect(await within(workoutsRow()).findByText(t('sharing.requested'))).toBeTruthy();
    expect(within(workoutsRow()).queryByText(t('sharing.notShared'))).toBeNull();
    release();
    expect(await within(workoutsRow()).findByText(t('sharing.notShared'))).toBeTruthy();
    expectHeadingOutline();
  });

  test('UIAC-SCR033-02 T-098 a failed change shows the previous confirmed state and "Modificarea nu a fost aplicată…"', async () => {
    const { consent, route } = setup();
    consent.answer.set('changeGrant', { ok: false, error: { kind: 'denied' } });
    const { user } = renderApp({ route, width, account: CLIENT, data: { consent } });
    await user.click(
      await within(await screen.findByRole('group', { name: t('sharing.workouts') })).findByRole('button', {
        name: t('sharing.revoke'),
      }),
    );
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('sharing.revoke') }));
    expect(await within(workoutsRow()).findByText(t('sharing.failed'))).toBeTruthy();
    expect(within(workoutsRow()).getByText(t('sharing.shared'))).toBeTruthy();
  });

  test('UIAC-SCR033-02 T-098 an unanswered revoke reads "Neconfirmat încă" until a reload shows it applied', async () => {
    const { consent, route } = setup();
    consent.answer.set('changeGrant', { ok: false, error: { kind: 'unconfirmed' } });
    const { user } = renderApp({ route, width, account: CLIENT, data: { consent } });
    await user.click(
      await within(await screen.findByRole('group', { name: t('sharing.workouts') })).findByRole('button', {
        name: t('sharing.revoke'),
      }),
    );
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('sharing.revoke') }));
    expect(await within(workoutsRow()).findByText(t('state.unconfirmed'))).toBeTruthy();
    expect(within(workoutsRow()).queryByText(t('sharing.failed'))).toBeNull();
    expect(within(workoutsRow()).getByText(t('sharing.shared'))).toBeTruthy();

    // The resent command was applied: the reload after the next change shows it, and the mark goes.
    consent.answer.delete('changeGrant');
    const pair = consent.connections[0];
    if (pair) pair.grants.workouts = { state: 'not_shared', version: 2 };
    const food = screen.getByRole('group', { name: t('sharing.food') });
    const action = within(food).getByRole('button').textContent ?? '';
    await user.click(within(food).getByRole('button'));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: action }));
    expect(await within(workoutsRow()).findByText(t('sharing.notShared'))).toBeTruthy();
    expect(within(workoutsRow()).queryByText(t('state.unconfirmed'))).toBeNull();

    // The mark is gone for good: sharing again elsewhere and another reload does not bring it back.
    if (pair) pair.grants.workouts = { state: 'shared', version: 3 };
    const reload = within(food).getByRole('button').textContent ?? '';
    await user.click(within(food).getByRole('button'));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: reload }));
    expect(await within(workoutsRow()).findByText(t('sharing.shared'))).toBeTruthy();
    expect(within(workoutsRow()).queryByText(t('state.unconfirmed'))).toBeNull();
  });

  test('an unanswered share reads "Neconfirmat încă", not "not applied"', async () => {
    const { consent, route } = setup();
    const pair = consent.connections[0];
    if (pair) pair.grants.workouts = { state: 'not_shared', version: 2 };
    consent.answer.set('changeGrant', { ok: false, error: { kind: 'unconfirmed' } });
    const { user } = renderApp({ route, width, account: CLIENT, data: { consent } });
    await user.click(
      await within(await screen.findByRole('group', { name: t('sharing.workouts') })).findByRole('button', {
        name: t('sharing.share'),
      }),
    );
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('sharing.share') }));
    expect(await within(workoutsRow()).findByText(t('state.unconfirmed'))).toBeTruthy();
    expect(within(workoutsRow()).queryByText(t('sharing.failed'))).toBeNull();
  });

  test('UIAC-SCR033-03 a confirmed change lists the new and previous versions with their times', async () => {
    const { consent, route } = setup();
    const { user } = renderApp({ route, width, account: CLIENT, data: { consent } });
    await user.click(
      await within(await screen.findByRole('group', { name: t('sharing.workouts') })).findByRole('button', {
        name: t('sharing.revoke'),
      }),
    );
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('sharing.revoke') }));
    const history = screen.getByRole('heading', { level: 2, name: t('sharing.history') }).parentElement as HTMLElement;
    await waitFor(() => expect(within(history).getAllByText(new RegExp(`${t('sharing.workouts')}: `))).toHaveLength(2));
    expect(within(history).getByText(new RegExp(`${t('sharing.workouts')}: ${t('sharing.notShared')}$`))).toBeTruthy();
    expect(within(history).getByText(new RegExp(`${t('sharing.workouts')}: ${t('sharing.shared')}$`))).toBeTruthy();
    expect(within(history).getAllByText(/\d{1,2} dec\./).length).toBeGreaterThanOrEqual(2);
  });

  test('UIAC-SCR033-04 a stale version: "Între timp, partajarea a fost modificată.", refreshed state, no second request', async () => {
    const { consent, route } = setup();
    const { user } = renderApp({ route, width, account: CLIENT, data: { consent } });
    const row = await screen.findByRole('group', { name: t('sharing.workouts') });
    await within(row).findByRole('button', { name: t('sharing.revoke') });
    // Meanwhile, another device revoked workouts (version 2).
    const pair = consent.connections[0];
    if (pair) pair.grants.workouts = { state: 'not_shared', version: 2 };
    await user.click(within(workoutsRow()).getByRole('button', { name: t('sharing.revoke') }));
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: t('sharing.revoke') }));
    expect(await screen.findByText(t('sharing.stale'))).toBeTruthy();
    expect(await within(workoutsRow()).findByText(t('sharing.notShared'))).toBeTruthy();
    expect(consent.calls.filter((c) => c.name === 'changeGrant')).toHaveLength(1);
  });

  test('SCR-033 AC-F002-04 a trainer opening the client-side sharing screen finds no controls', async () => {
    const consent = fakeConsent({ me: ALEX.id });
    const pair = connection(CLIENT.id, { myPosition: 'trainer' });
    consent.connections.push(pair);
    renderApp({
      route: `/conexiuni/antrenor/${pair.relationshipId}`,
      width,
      account: { id: ALEX.id, email: ALEX.email },
      data: { consent },
    });
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('sharing.revoke') })).toBeNull();
  });
});
