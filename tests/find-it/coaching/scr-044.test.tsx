// SCR-044 Client session (trainer; screens.md; ui-tests.md §3): UIAC-SCR044-01..08 at 390 and 1280 px (WP-059, WP-055,
// WP-057). The fakes answer as row-level security would: after a confirmed revocation the session, its notes and the
// client's comments read as missing and a publish answers `denied` (D-349, D-424).
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { note } from '../fakes/coaching.ts';
import { WIDTHS } from '../setup.tsx';
import {
  ANA,
  clientRoute,
  LABEL,
  renderTrainer,
  resetCoaching,
  revoke,
  sessionOn,
  trainerWorld,
  TRAINER,
  type Trainer,
} from './coaching-render.tsx';
import { sectionOf } from './coaching-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/coaching.ts';
import '../modules/home.ts';

afterEach(resetCoaching);

const route = (world: Trainer, date = '2026-12-08') => `${clientRoute(world)}/sesiune/${sessionOn(world, date).id}`;

describe.each(WIDTHS)('SCR-044 at %i px', (width) => {
  test('UIAC-SCR044-07 TV-016: "Data trecută (7 dec.): 30 kg × 8" under "Ramat cu haltera"', async () => {
    const world = trainerWorld();
    renderTrainer(world, { route: route(world), width });
    expect(
      await screen.findByRole('heading', { level: 1, name: t('tsession.title', { label: LABEL, date: '8 dec.' }) }),
    ).toBeTruthy();
    const block = sectionOf(screen.getByRole('heading', { level: 2, name: 'Ramat cu haltera' }));
    expect(within(block).getByText('30 kg × 10')).toBeTruthy();
    expect(within(block).getByText(`${t('trainer.previousSession', { date: '7 dec.' })} 30 kg × 8`)).toBeTruthy();
    // G-057 two panes: the sets sit in the first pane of the client.css grid.
    expect(block.closest('.client__session')?.children[0]?.contains(block)).toBe(true);
  });

  test('UIAC-SCR044-05 UIAC-SCR044-03 read only: no set edit or delete control, no rest, timer or reminder text', async () => {
    const world = trainerWorld();
    renderTrainer(world, { route: route(world), width });
    await screen.findByRole('heading', { level: 2, name: 'Ramat cu haltera' });
    expect(screen.queryByRole('button', { name: rowName('active.editSet') })).toBeNull();
    expect(screen.queryByRole('button', { name: rowName('active.deleteSet') })).toBeNull();
    expect(screen.queryByRole('button', { name: t('session.delete') })).toBeNull();
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/Pauză|Memento|\d+:\d\d\b(?! )|\d+ s\b|\d+ min\b/);
  });

  test('UIAC-SCR044-01 typing "+2 repetări la 30 kg" and "Adaugă": the note shows under "Notițele tale" with the time', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: route(world), width });
    const box = await screen.findByLabelText(t('note.label'));
    const add = screen.getByRole('button', { name: t('note.publish') });
    expect(add.getAttribute('aria-disabled')).toBe('true'); // T-107: empty text cannot be published
    await user.type(box, '   ');
    expect(add.getAttribute('aria-disabled')).toBe('true');
    await user.clear(box);
    await user.type(box, '+2 repetări la 30 kg');
    await user.click(add);
    const mine = sectionOf(screen.getByRole('heading', { level: 2, name: t('note.mine') }));
    const article = await within(mine).findByRole('article');
    expect(within(article).getByText('+2 repetări la 30 kg')).toBeTruthy();
    expect(within(article).getByText(/\d{1,2} dec\.,? \d{2}:\d{2}/)).toBeTruthy();
    expect(await screen.findByText(t('note.published'))).toBeTruthy();
    const call = world.coaching.calls.find((c) => c.name === 'publishSessionNote');
    expect(call?.args).toMatchObject({ reviewedRevision: 1, body: '+2 repetări la 30 kg' });
  });

  test('UIAC-SCR044-02 revoked while typing: "Nu mai ai acces la acest antrenament." is announced, no note listed', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: route(world), width });
    await user.type(await screen.findByLabelText(t('note.label')), 'Bine lucrat');
    revoke(world, 'workouts');
    await user.click(screen.getByRole('button', { name: t('note.publish') }));
    expect((await screen.findByRole('alert')).textContent).toContain(t('note.deniedPublish'));
    expect((screen.getByLabelText(t('note.label')) as HTMLTextAreaElement).value).toBe('Bine lucrat');
    expect(screen.queryByRole('heading', { level: 2, name: 'Ramat cu haltera' })).toBeNull();
    await waitFor(() => expect(screen.queryAllByRole('article')).toHaveLength(0));
    expect(world.coaching.notes).toHaveLength(0);
  });

  test('G-051 leaving with note text asks "Renunți la notiță?": keep editing stays, discard goes back', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: route(world), width });
    const here = window.location.pathname;
    await user.type(await screen.findByLabelText(t('note.label')), 'Nu am terminat');
    await user.click(screen.getByRole('link', { name: t('nav.journal') }));
    const prompt = await screen.findByRole('alertdialog', { name: t('note.discard.title') });
    expect(window.location.pathname).toBe(here);
    await user.click(within(prompt).getByRole('button', { name: t('note.keepEditing') }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(window.location.pathname).toBe(here);
    expect((screen.getByLabelText(t('note.label')) as HTMLTextAreaElement).value).toBe('Nu am terminat');
    await user.click(screen.getByRole('link', { name: t('nav.journal') }));
    await user.click(
      within(await screen.findByRole('alertdialog', { name: t('note.discard.title') })).getByRole('button', {
        name: t('note.discardAction'),
      }),
    );
    await waitFor(() => expect(window.location.pathname).not.toBe(here));
    expect(world.coaching.notes).toHaveLength(0);
  });

  test('G-051 the system Back with note text asks first and the page stays', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: clientRoute(world), width });
    const row = await waitFor(() => {
      const found = screen.getAllByRole('link').find((a) => (a.getAttribute('href') ?? '').includes('/sesiune/'));
      if (!found) throw new Error('no session row yet');
      return found;
    });
    await user.click(row); // an in-app step, so the system Back has a screen to return to
    const here = window.location.pathname;
    await user.type(await screen.findByLabelText(t('note.label')), 'Nu am terminat');
    act(() => window.history.back());
    await screen.findByRole('alertdialog', { name: t('note.discard.title') });
    expect(window.location.pathname).toBe(here);
    expect((screen.getByLabelText(t('note.label')) as HTMLTextAreaElement).value).toBe('Nu am terminat');
  });

  test('G-051 an empty note box leaves without a prompt', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: route(world), width });
    const here = window.location.pathname;
    await screen.findByLabelText(t('note.label'));
    await user.click(screen.getByRole('link', { name: t('nav.journal') }));
    await waitFor(() => expect(window.location.pathname).not.toBe(here));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  test('UIAC-SCR044-04 a slow publish pressed twice sends one request', async () => {
    const world = trainerWorld();
    let release: () => void = () => undefined;
    world.coaching.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { user } = renderTrainer(world, { route: route(world), width });
    await user.type(await screen.findByLabelText(t('note.label')), 'Bine lucrat');
    const add = screen.getByRole('button', { name: t('note.publish') });
    await user.click(add);
    await user.click(add);
    release();
    await screen.findByText(t('note.published'));
    expect(world.coaching.calls.filter((c) => c.name === 'publishSessionNote')).toHaveLength(1);
  });

  test('UIAC-SCR044-06 a comment by Ana reads "Ana – luni/joi (ana@exemplu.ro)"', async () => {
    const world = trainerWorld();
    const s = sessionOn(world, '2026-12-08');
    world.coaching.comments.push({
      id: '7ec00000-0000-4000-8000-000000000999' as never,
      sessionId: s.id,
      clientId: ANA.id as AccountId,
      body: 'Am trecut la ramat la scripete',
      createdAt: '2026-12-08T17:10:00.000Z' as Instant,
      editedAt: null,
      deletedAt: null,
      revision: 1,
    });
    renderTrainer(world, { route: route(world), width });
    const section = sectionOf(await screen.findByRole('heading', { level: 2, name: t('note.clientComments') }));
    const article = await within(section).findByRole('article');
    expect(within(article).getByText('Am trecut la ramat la scripete')).toBeTruthy();
    expect(within(article).getByText(new RegExp(`^${LABEL} \\(${ANA.email}\\) · `))).toBeTruthy();
  });

  test('T-099 BR-024 a denied read on focus clears the shown session: no set and no note remain', async () => {
    const world = trainerWorld();
    const s = sessionOn(world, '2026-12-08');
    world.coaching.notes.push(note({ sessionId: s.id, trainerId: TRAINER.id, body: 'Notă veche' }));
    renderTrainer(world, { route: route(world), width });
    expect(await screen.findByText('30 kg × 10')).toBeTruthy();
    expect(await screen.findByText('Notă veche')).toBeTruthy();
    // The server now denies the session (row-level security), while the cached connection still says shared.
    world.reads.readable = () => false;
    fireEvent.focus(window);
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(screen.queryByText('30 kg × 10')).toBeNull();
    expect(screen.queryByText('Notă veche')).toBeNull();
  });

  test('UIAC-SCR044-08 a published note, then workouts revoked: reopening shows the denied state, not the note', async () => {
    const world = trainerWorld();
    const s = sessionOn(world, '2026-12-08');
    world.coaching.notes.push(note({ sessionId: s.id, trainerId: TRAINER.id, body: 'Notă veche' }));
    const first = renderTrainer(world, { route: route(world), width });
    expect(await screen.findByText('Notă veche')).toBeTruthy();
    first.unmount();
    revoke(world, 'workouts');
    renderTrainer(world, { route: route(world), width });
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(screen.queryByText('Notă veche')).toBeNull();
    fireEvent.focus(window);
    expect(screen.queryByText('Notă veche')).toBeNull();
  });
});
