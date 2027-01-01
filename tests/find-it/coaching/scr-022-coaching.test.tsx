// SCR-022 coaching slot (client mode; screens.md; ui-tests.md §3): UIAC-SCR022-01, -02, -03, -06, -08 and T-236 at 390
// and 1280 px (WP-055, WP-057). The client's own session renders through strength's SessionScreen; the slot holds the
// trainers' notes and her comments (RV2-016). UIAC-SCR021-11 / T-173 (no comment control on a draft) is proved in
// tests/find-it/strength/scr-021-active.test.tsx: the active workout screen has no coaching slot.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { Instant } from '@reps/shared/time';
import { fakeCoaching, note, type FakeCoaching } from '../fakes/coaching.ts';
import { ALEX, connection, fakeConsent } from '../fakes/consent.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS, type Width } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import { resetCoaching } from './coaching-render.tsx';
import { sectionOf } from './coaching-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/coaching.ts';
import '../modules/strength.ts';
import '../modules/strength-slots.ts';

afterEach(async () => {
  await resetStrength();
  await resetCoaching();
});

function open(
  width: Width,
  options: {
    connected: boolean;
    shared?: boolean;
    seed?: (c: FakeCoaching, sessionId: string) => void;
    /** The first reads of the connections fail this many times. */
    connectionFailures?: number;
  },
) {
  const strength = fakeStrength();
  const row = strength.seedExercise('Ramat cu haltera');
  const session = strength.seedSession({
    date: '2026-12-08',
    sets: [{ exercise: row, load: '30', unit: 'kg', reps: 10 }],
  });
  const consent = fakeConsent({ me: CLIENT.id });
  if (options.connected) {
    consent.connections.push(
      connection(CLIENT.id, {
        grants: {
          workouts: { state: options.shared === false ? 'not_shared' : 'shared', version: 1 },
          nutrition: { state: 'not_shared', version: 1 },
        },
      }),
    );
  }
  let failures = options.connectionFailures ?? 0;
  const listConnections = consent.listMyConnections.bind(consent);
  consent.listMyConnections = async () => {
    if (failures === 0) return listConnections();
    failures -= 1;
    return { ok: false, error: { kind: 'offline' } } as never;
  };
  const coaching = fakeCoaching({ me: CLIENT.id, role: 'client' });
  options.seed?.(coaching, session.id);
  const rendered = renderStrength({
    route: `/antrenamente/sesiune/${session.id}`,
    width,
    strength,
    data: { consent, coaching },
  });
  return { ...rendered, coaching, sessionId: session.id };
}

describe('a retry that cannot be sent', () => {
  test.each(['offline', 'unauthenticated'])('keeps the operation id and stays unconfirmed (%s)', async (kind) => {
    const { user, coaching } = open(390, {
      connected: true,
      seed: (c) => c.answer.set('addSessionComment', { ok: false, error: { kind: 'unconfirmed' } }),
    });
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    await user.type(screen.getByRole('textbox', { name: t('comment.label') }), 'Salut');
    await user.click(screen.getByRole('button', { name: t('comment.save') }));
    const retry = await screen.findByRole('button', { name: t('action.retry') });
    coaching.answer.set('addSessionComment', { ok: false, error: { kind } });
    await user.click(retry);
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    const sent = coaching.calls.filter((c) => c.name === 'addSessionComment').map((c) => c.operationId);
    expect(sent).toHaveLength(3);
    expect(new Set(sent).size).toBe(1);
  });
});

describe('a save without a health consent', () => {
  test('says that the consent was withdrawn', async () => {
    const { user } = open(390, {
      connected: true,
      seed: (c) => c.answer.set('addSessionComment', { ok: false, error: { kind: 'consent_required' } }),
    });
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    await user.type(screen.getByRole('textbox', { name: t('comment.label') }), 'Salut');
    await user.click(screen.getByRole('button', { name: t('comment.save') }));
    expect(await screen.findByText(t('consent.required'))).toBeTruthy();
  });
});

describe.each(WIDTHS)('SCR-022 coaching at %i px', (width) => {
  test('UIAC-SCR022-01 TV-029: the note text and "Antrenamentul a fost modificat după această notiță" are found', async () => {
    const { coaching } = open(width, {
      connected: true,
      seed: (c, sessionId) => c.notes.push(note({ sessionId: sessionId as never, workoutChangedAfterNote: true })),
    });
    const section = sectionOf(await screen.findByRole('heading', { level: 2, name: t('session.notes') }));
    const article = await within(section).findByRole('article');
    expect(within(article).getByText('+2 repetări la 30 kg')).toBeTruthy();
    expect(within(article).getByText(t('note.changedAfter'))).toBeTruthy();
    expect(within(article).getByText(new RegExp(`^${ALEX.name} · `))).toBeTruthy();
    // C-CH-04: the panel records the display once (no IntersectionObserver in jsdom: on render).
    await waitFor(() => expect(coaching.calls.filter((x) => x.name === 'recordNoteDisplayed')).toHaveLength(1));
  });

  test('UIAC-SCR022-02 an edited note: "Editată" is found and the time is the first publication time', async () => {
    open(width, {
      connected: true,
      seed: (c, sessionId) =>
        c.notes.push(
          note({
            sessionId: sessionId as never,
            firstPublishedAt: '2026-12-08T17:02:00.000Z' as Instant,
            editedAt: '2026-12-09T08:30:00.000Z' as Instant,
          }),
        ),
    });
    const article = await screen.findByRole('article');
    expect(within(article).getByText(t('note.edited'))).toBeTruthy();
    expect(within(article).getByText(/8 dec\./)).toBeTruthy();
    expect(within(article).queryByText(/9 dec\./)).toBeNull();
  });

  test('UIAC-SCR022-03 T-236 workouts shared with Alex: the composer names Alex before Save, linked to the box', async () => {
    const { user } = open(width, { connected: true });
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    const audience = t('comment.visibleTo', { trainers: ALEX.name });
    expect(screen.getByRole('textbox', { name: t('comment.label'), description: audience })).toBeTruthy();
    expect(screen.getByRole('button', { name: t('comment.save') }).getAttribute('aria-disabled')).toBe('true');
  });

  test('UIAC-SCR022-03 T-236 no trainer sharing workouts: "Vizibil doar pentru tine"', async () => {
    const { user } = open(width, { connected: true, shared: false });
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    expect(screen.getByRole('textbox', { name: t('comment.label'), description: t('comment.onlyYou') })).toBeTruthy();
  });

  test('connections unreadable: no "only you" claim and no composer; Retry reads them and names the audience', async () => {
    const { user } = open(width, { connected: true, connectionFailures: 1 });
    const comments = sectionOf(await screen.findByRole('heading', { level: 2, name: t('session.comments') }));
    const retry = await within(comments).findByRole('button', { name: t('action.retry') });
    expect(screen.queryByText(t('comment.onlyYou'))).toBeNull();
    expect(
      within(comments)
        .getByRole('button', { name: t('comment.add') })
        .getAttribute('aria-disabled'),
    ).toBe('true');
    await user.click(retry);
    expect(await screen.findByText(t('comment.visibleTo', { trainers: ALEX.name }))).toBeTruthy();
    expect(
      within(comments)
        .getByRole('button', { name: t('comment.add') })
        .getAttribute('aria-disabled'),
    ).toBeNull();
  });

  test('UIAC-SCR022-06 no notes and no connection: no "Notițele antrenorului"; "Adaugă comentariu" and "only you" are reachable', async () => {
    open(width, { connected: false });
    expect(await screen.findByRole('button', { name: t('comment.add') })).toBeTruthy();
    expect(screen.getByText(t('comment.onlyYou'))).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('heading', { name: t('session.notes') })).toBeNull());
  });

  test('SCR-022 Partial: notes loaded, comments failed: the comments area alone shows a retry that loads them', async () => {
    const { coaching, user } = open(width, {
      connected: true,
      seed: (c, sessionId) => {
        c.notes.push(note({ sessionId: sessionId as never }));
        c.answer.set('listSessionComments', { ok: false, error: { kind: 'offline' } });
      },
    });
    const notes = sectionOf(await screen.findByRole('heading', { level: 2, name: t('session.notes') }));
    const comments = sectionOf(screen.getByRole('heading', { level: 2, name: t('session.comments') }));
    // G-057 two panes: the coaching panel is the second pane of the strength.css grid.
    expect(notes.closest('.strength__session')?.children[1]?.contains(notes)).toBe(true);
    const retry = await within(comments).findByRole('button', { name: t('action.retry') });
    expect(within(notes).queryByRole('button', { name: t('action.retry') })).toBeNull();
    expect(within(notes).queryByText(t('error.generic'))).toBeNull();
    const listed = coaching.calls.filter((c) => c.name === 'listSessionNotes').length;
    await user.click(retry);
    await waitFor(() => expect(within(comments).queryByRole('button', { name: t('action.retry') })).toBeNull());
    expect(coaching.calls.filter((c) => c.name === 'listSessionComments')).toHaveLength(2);
    expect(coaching.calls.filter((c) => c.name === 'listSessionNotes')).toHaveLength(listed);
  });

  test('UIAC-SCR022-08 a comment save that times out: two retries carry the same operation id; one comment listed', async () => {
    const { user, coaching } = open(width, { connected: true });
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    await user.type(screen.getByLabelText(t('comment.label')), 'Am trecut la ramat la scripete');
    coaching.answer.set('addSessionComment', { ok: false, error: { kind: 'unconfirmed' } });
    await user.click(screen.getByRole('button', { name: t('comment.save') }));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    coaching.answer.set('addSessionComment', { ok: false, error: { kind: 'unconfirmed' } });
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(coaching.calls.filter((c) => c.name === 'addSessionComment')).toHaveLength(2));
    await user.click(await screen.findByRole('button', { name: t('action.retry') }));
    const sends = coaching.calls.filter((c) => c.name === 'addSessionComment');
    await waitFor(() => expect(sends).toHaveLength(3));
    expect(new Set(sends.map((c) => c.operationId)).size).toBe(1);
    const section = sectionOf(screen.getByRole('heading', { level: 2, name: t('session.comments') }));
    await waitFor(() => expect(within(section).getAllByRole('article')).toHaveLength(1));
    expect(within(section).getByText('Am trecut la ramat la scripete')).toBeTruthy();
  });

  test('UIAC-SCR022-10 T-231 a deleted session takes its note and comment with it; Undo brings both back', async () => {
    const { user } = open(width, {
      connected: true,
      seed: (c, sessionId) => {
        c.notes.push(note({ sessionId: sessionId as never }));
        c.comments.push({
          id: '7e0c0000-0000-4000-8000-000000000001' as never,
          sessionId: sessionId as never,
          clientId: CLIENT.id,
          body: 'Am trecut la ramat la scripete',
          createdAt: '2026-12-08T18:00:00.000Z' as Instant,
          editedAt: null,
          deletedAt: null,
          revision: 1,
        });
      },
    });
    expect(await screen.findByText('+2 repetări la 30 kg')).toBeTruthy();
    expect(await screen.findByText('Am trecut la ramat la scripete')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('session.delete') }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('session.deleted') })).toBeTruthy();
    expect(screen.queryByText('+2 repetări la 30 kg')).toBeNull();
    expect(screen.queryByText('Am trecut la ramat la scripete')).toBeNull();
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    expect(await screen.findByText('+2 repetări la 30 kg')).toBeTruthy();
    expect(await screen.findByText('Am trecut la ramat la scripete')).toBeTruthy();
  });

  test('AC-F069 a comment is edited and deleted with Undo', async () => {
    const { user } = open(width, { connected: true });
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    await user.type(screen.getByLabelText(t('comment.label')), 'Prima variantă');
    await user.click(screen.getByRole('button', { name: t('comment.save') }));
    const section = sectionOf(screen.getByRole('heading', { level: 2, name: t('session.comments') }));
    await user.click(await within(section).findByRole('button', { name: rowName('action.edit') }));
    const box = screen.getByLabelText(t('comment.label'));
    await user.clear(box);
    await user.type(box, 'A doua variantă');
    await user.click(screen.getByRole('button', { name: t('comment.save') }));
    expect(await within(section).findByText('A doua variantă')).toBeTruthy();
    expect(within(section).getByText(t('note.edited'))).toBeTruthy();
    await user.click(within(section).getByRole('button', { name: rowName('action.delete') }));
    expect(await screen.findByText(t('comment.deleted'))).toBeTruthy();
    await waitFor(() => expect(within(section).queryByText('A doua variantă')).toBeNull());
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    expect(await within(section).findByText('A doua variantă')).toBeTruthy();
  });
});

const comment = (sessionId: string, over: Record<string, unknown> = {}) => ({
  id: 'ce000000-0000-4000-8000-000000000001' as never,
  sessionId: sessionId as never,
  clientId: CLIENT.id,
  body: 'Primul',
  revision: 1,
  createdAt: '2026-12-08T17:30:00.000Z' as Instant,
  editedAt: null,
  deletedAt: null,
  ...over,
});

describe('comment conflict and retry (audit batch B011)', () => {
  test('a stale edit keeps the typed text beside the current one', async () => {
    const { user } = open(390, {
      connected: true,
      seed: (c, sessionId) => {
        c.comments.push(comment(sessionId) as never);
        c.answer.set('editSessionComment', {
          ok: false,
          error: {
            kind: 'stale_revision',
            currentRevision: 2,
            current: comment(sessionId, { body: 'Schimbat altundeva', revision: 2 }),
          },
        });
      },
    });
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${t('action.edit')}: `) }));
    const box = screen.getByRole('textbox', { name: t('comment.label') });
    await user.clear(box);
    await user.type(box, 'Al meu');
    await user.click(screen.getByRole('button', { name: t('comment.save') }));
    expect(await screen.findByText('Schimbat altundeva')).toBeTruthy();
    expect((screen.getByRole('textbox', { name: t('comment.label') }) as HTMLTextAreaElement).value).toBe('Al meu');
  });

  test('an unconfirmed delete is retried with the same operation id', async () => {
    const { user, coaching } = open(390, {
      connected: true,
      seed: (c, sessionId) => {
        c.comments.push(comment(sessionId) as never);
        c.answer.set('setSessionCommentDeleted', { ok: false, error: { kind: 'unconfirmed' } });
      },
    });
    await user.click(await screen.findByRole('button', { name: new RegExp(`^${t('action.delete')}: `) }));
    await user.click(await screen.findByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(coaching.calls.filter((c) => c.name === 'setSessionCommentDeleted')).toHaveLength(2));
    const sent = coaching.calls.filter((c) => c.name === 'setSessionCommentDeleted').map((c) => c.operationId);
    expect(new Set(sent).size).toBe(1);
  });
});
