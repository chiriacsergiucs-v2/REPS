// SCR-042 Client page (trainer; screens.md; ui-tests.md §3): UIAC-SCR042-01..08, T-166 and T-239 (list part) at 390 and
// 1280 px (WP-059, WP-056). The fakes answer as row-level security would: a category not shared reads nothing.
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import type { Uuid } from '../../../apps/web/src/shared/ids.ts';
import type { Instant } from '../../../apps/web/src/shared/time.ts';
import { session, set } from '../fakes/coaching.ts';
import { setOnline } from '../strength/strength-render.tsx';
import { expectHeadingOutline, WIDTHS } from '../setup.tsx';
import {
  ANA,
  clientRoute,
  LABEL,
  renderTrainer,
  resetCoaching,
  revoke,
  sessionOn,
  trainerWorld,
} from './coaching-render.tsx';
import { must } from './coaching-render.tsx';

afterEach(async () => {
  setOnline(true);
  await resetCoaching();
});

const sessionRows = () =>
  screen.queryAllByRole('link').filter((a) => (a.getAttribute('href') ?? '').includes('/sesiune/'));

describe.each(WIDTHS)('SCR-042 at %i px', (width) => {
  test('UIAC-SCR042-01 nothing shared: both "not shared" lines, no session row, no request for client entries', async () => {
    const world = trainerWorld({ workouts: 'not_shared', nutrition: 'not_shared' });
    renderTrainer(world, { route: clientRoute(world), width });
    expect(await screen.findByRole('heading', { level: 1, name: LABEL })).toBeTruthy();
    expect(screen.getByText(ANA.email)).toBeTruthy();
    expect(screen.getByText(t('client.workoutsNotShared'))).toBeTruthy();
    expect(screen.getByText(t('client.foodNotShared'))).toBeTruthy();
    expect(sessionRows()).toHaveLength(0);
    expect(world.reads.calls.filter((c) => c.name === 'listClientSessions')).toHaveLength(0);
    expectHeadingOutline();
  });

  test('SCR-042 CMP-170 workouts shared: "Partajează cu tine: antrenamente" after the note slot, before the sessions', async () => {
    const world = trainerWorld({ workouts: 'shared', nutrition: 'not_shared' });
    renderTrainer(world, { route: clientRoute(world), width });
    const line = await screen.findByText(t('conn.sharedWithYou', { categories: t('category.workouts') }));
    const email = screen.getByText(ANA.email);
    const workouts = screen.getByRole('heading', { level: 2, name: t('client.workouts') });
    expect(email.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(line.compareDocumentPosition(workouts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // G-057 two panes: the line sits in the first pane and the sessions in the second (the grid is in client.css).
    const panes = line.closest('.client__panes');
    expect(panes?.children[0]?.contains(line)).toBe(true);
    expect(panes?.children[1]?.contains(workouts)).toBe(true);
  });

  test('SCR-042 CMP-170 both categories shared, then nothing shared: the line follows the confirmed grants', async () => {
    const world = trainerWorld();
    renderTrainer(world, { route: clientRoute(world), width });
    const both = [t('category.workouts'), t('category.food')].join(', ');
    expect(await screen.findByText(t('conn.sharedWithYou', { categories: both }))).toBeTruthy();
    revoke(world, 'workouts');
    revoke(world, 'nutrition');
    fireEvent.focus(window);
    expect(await screen.findByText(t('conn.nothingShared'))).toBeTruthy();
    expect(screen.queryByText(t('conn.sharedWithYou', { categories: both }))).toBeNull();
  });

  test('UIAC-SCR042-08 TV-016: the 8 Dec row is first and shows its date and "Ramat cu haltera"', async () => {
    const world = trainerWorld();
    renderTrainer(world, { route: clientRoute(world), width });
    await waitFor(() => expect(sessionRows()).toHaveLength(2));
    const [first, second] = sessionRows();
    expect(within(must(first)).getByText('8 dec.')).toBeTruthy();
    expect(within(must(first)).getByText('Ramat cu haltera')).toBeTruthy();
    expect(within(must(second)).getByText('7 dec.')).toBeTruthy();
    expect(must(first).getAttribute('href')).toBe(
      href(`${clientRoute(world)}/sesiune/${sessionOn(world, '2026-12-08').id}`),
    );
    expect(screen.getByRole('link', { name: t('client.foodToday') }).getAttribute('href')).toBe(
      href(`${clientRoute(world)}/mancare/2026-12-08`),
    );
  });

  test('UIAC-SCR042-05 T-239 two sessions of 3 and 5 sets: two rows and no set count anywhere', async () => {
    const world = trainerWorld({ workouts: 'shared', nutrition: 'not_shared' });
    world.reads.sessions = [
      session(ANA.id, { sets: [set(), set({ position: 2 }), set({ position: 3 })] }),
      session(ANA.id, { sessionDate: '2026-12-06' as never, sets: [1, 2, 3, 4, 5].map((p) => set({ position: p })) }),
    ];
    renderTrainer(world, { route: clientRoute(world), width });
    await waitFor(() => expect(sessionRows()).toHaveLength(2));
    expect(document.body.textContent ?? '').not.toMatch(/\d+ (set|seturi|de seturi)/);
  });

  test('UIAC-SCR042-03 revoked and confirmed: on focus "Nu mai ai acces la aceste date." and no row remains', async () => {
    const world = trainerWorld();
    renderTrainer(world, { route: clientRoute(world), width });
    await waitFor(() => expect(sessionRows()).toHaveLength(2));
    revoke(world, 'workouts');
    fireEvent.focus(window);
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(sessionRows()).toHaveLength(0);
  });

  test('T-099 BR-024 a denied list read on focus clears the cached session rows', async () => {
    const world = trainerWorld();
    renderTrainer(world, { route: clientRoute(world), width });
    await waitFor(() => expect(sessionRows()).toHaveLength(2));
    // The server now returns nothing (row-level security), while the connection still reads as shared.
    world.reads.readable = () => false;
    fireEvent.focus(window);
    expect(await screen.findByText(t('client.noSessions'))).toBeTruthy();
    expect(sessionRows()).toHaveLength(0);
    expect(screen.queryByText('Ramat cu haltera')).toBeNull();
  });

  test('UIAC-SCR042-04 offline: no client session row is rendered and the offline line shows', async () => {
    setOnline(false);
    const world = trainerWorld();
    renderTrainer(world, { route: clientRoute(world), width });
    expect(await screen.findByRole('heading', { level: 1, name: LABEL })).toBeTruthy();
    expect(screen.getAllByText(t('client.offline')).length).toBeGreaterThan(0);
    expect(sessionRows()).toHaveLength(0);
    expect(world.reads.calls).toHaveLength(0);
  });

  test('UIAC-SCR042-02 T-166 a pinned note: its aside is the first content after the h1 header block', async () => {
    const world = trainerWorld();
    world.coaching.prep.set(world.pair.relationshipId, {
      relationshipId: world.pair.relationshipId as Uuid,
      body: 'Genunchi stâng sensibil',
      updatedAt: '2026-12-07T10:00:00.000Z' as Instant,
      revision: 1,
      hidden: false,
    });
    renderTrainer(world, { route: clientRoute(world), width });
    const aside = await screen.findByRole('complementary', { name: t('prep.heading') });
    expect(await within(aside).findByText('Genunchi stâng sensibil')).toBeTruthy();
    expect(within(aside).getByText(t('reminder.private'))).toBeTruthy();
    const h1 = screen.getByRole('heading', { level: 1, name: LABEL });
    const email = screen.getByText(ANA.email);
    const workouts = screen.getByRole('heading', { level: 2, name: t('client.workouts') });
    const follows = (a: Node, b: Node) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(follows(h1, email) && follows(email, aside) && follows(aside, workouts)).toBe(true);
  });

  test('UIAC-SCR042-07 delete confirmed, then "Anulează ștergerea": the same note text shows again', async () => {
    const world = trainerWorld();
    world.coaching.prep.set(world.pair.relationshipId, {
      relationshipId: world.pair.relationshipId as Uuid,
      body: 'Genunchi stâng sensibil',
      updatedAt: '2026-12-07T10:00:00.000Z' as Instant,
      revision: 1,
      hidden: false,
    });
    const { user } = renderTrainer(world, { route: clientRoute(world), width });
    const aside = await screen.findByRole('complementary', { name: t('prep.heading') });
    await user.click(await within(aside).findByRole('button', { name: t('prep.delete') }));
    const dialog = await screen.findByRole('alertdialog', { name: t('prep.deleteConfirm') });
    await user.click(within(dialog).getByRole('button', { name: t('prep.delete') }));
    expect(await screen.findByText(t('prep.deleted'))).toBeTruthy();
    await waitFor(() => expect(within(aside).queryByText('Genunchi stâng sensibil')).toBeNull());
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    expect(await within(aside).findByText('Genunchi stâng sensibil')).toBeTruthy();
  });

  test('UIAC-SCR042-06 F-022, F-068 and F-069 off: rows and sets are found, no coaching part exists', async () => {
    const world = trainerWorld();
    const switches = { notes: false, comments: false, prep: false };
    const first = renderTrainer(world, { route: clientRoute(world), width, switches });
    await waitFor(() => expect(sessionRows()).toHaveLength(2));
    expect(screen.queryByText(t('prep.heading'))).toBeNull();
    expect(screen.queryByRole('button', { name: t('prep.pin') })).toBeNull();
    first.unmount();
    renderTrainer(world, {
      route: `${clientRoute(world)}/sesiune/${sessionOn(world, '2026-12-08').id}`,
      width,
      switches,
    });
    expect(await screen.findByRole('heading', { level: 2, name: 'Ramat cu haltera' })).toBeTruthy();
    expect(screen.getByText('30 kg × 10')).toBeTruthy();
    expect(screen.queryByText(t('prep.heading'))).toBeNull();
    expect(screen.queryByLabelText(t('note.label'))).toBeNull();
    expect(screen.queryByText(t('note.clientComments'))).toBeNull();
  });
});
