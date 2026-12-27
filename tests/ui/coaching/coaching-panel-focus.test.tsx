// Focus in the coaching panels (test-gaps "A11y focus"; audit batch B010, P5-25): the composer and the "add" button
// swap, a deleted comment's neighbour takes over, a published note takes focus and a closed
// preparation note dialog gives it back to its opener.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import type { ReactElement } from 'react';
import { clearPendingStore } from '@reps/backend';
import { t } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { PreparationNotePanel } from '../../../apps/web/src/domains/coaching/ui/PreparationNotePanel.tsx';
import { SessionCoachingPanel } from '../../../apps/web/src/domains/coaching/ui/SessionCoachingPanel.tsx';
import { ToastProvider, ToastRegion } from '../../../apps/web/src/ui-kit/index.ts';
import { fakeCoaching, note, type FakeCoaching } from '../../find-it/fakes/coaching.ts';
import { rowName } from '../../row-name.ts';

const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId;
const PAIR = '7e000000-0000-4000-8000-0000000000aa' as Uuid;
const SESSION = '7e000000-0000-4000-8000-0000000000bb' as Uuid;
const NOW = '2026-12-08T10:00:00.000Z' as Instant;

beforeEach(() => clearPendingStore());

const mount = (element: ReactElement) =>
  render(
    <ToastProvider routeKey="x">
      {element}
      <ToastRegion />
    </ToastProvider>,
  );

const comment = (n: number, body: string) => ({
  id: `7ec00000-0000-4000-8000-00000000000${n}` as Uuid,
  sessionId: SESSION,
  clientId: ME,
  body,
  createdAt: NOW,
  editedAt: null,
  deletedAt: null,
  revision: 1,
});

const clientPanel = (data: FakeCoaching) => (
  <SessionCoachingPanel
    mode="client"
    data={data}
    accountId={ME}
    sessionId={SESSION}
    features={{ notes: false, comments: true }}
    hasConnection={false}
    audience={[]}
  />
);

const heading = () => screen.getByRole('heading', { level: 2, name: t('session.comments') });
const box = (label: 'comment.label' | 'note.label') => screen.getByRole('textbox', { name: t(label) });

describe('client comments focus', () => {
  const client = (...comments: ReturnType<typeof comment>[]) => {
    const data = fakeCoaching({ me: ME, role: 'client', comments });
    mount(clientPanel(data));
    return userEvent.setup();
  };

  test('"add" focuses the composer; cancel and save focus the section heading', async () => {
    const user = client();
    await user.click(screen.getByRole('button', { name: t('comment.add') }));
    expect(document.activeElement).toBe(box('comment.label'));
    await user.click(screen.getByRole('button', { name: t('action.cancel') }));
    expect(document.activeElement).toBe(heading());

    await user.click(screen.getByRole('button', { name: t('comment.add') }));
    await user.type(box('comment.label'), 'A mers bine');
    await user.click(screen.getByRole('button', { name: t('comment.save') }));
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(heading()));
  });

  test('"edit" focuses the composer with the text', async () => {
    const user = client(comment(1, 'A mers greu'));
    await user.click(await screen.findByRole('button', { name: rowName('action.edit') }));
    expect(document.activeElement).toBe(box('comment.label'));
    expect((document.activeElement as HTMLTextAreaElement).value).toBe('A mers greu');
  });

  test('deleting a comment focuses the neighbour row', async () => {
    const user = client(comment(1, 'Prima'), comment(2, 'A doua'));
    await screen.findByText('A doua');
    await user.click(screen.getAllByRole('button', { name: rowName('action.delete') })[0] as HTMLElement);
    await waitFor(() => expect(screen.queryByText('Prima')).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: rowName('action.edit') })),
    );
  });
});

describe('trainer note focus', () => {
  const trainer = (data: FakeCoaching) =>
    mount(
      <SessionCoachingPanel
        mode="trainer"
        data={data}
        accountId={ME}
        sessionId={SESSION}
        features={{ notes: true, comments: false }}
        sessionRevision={1}
        clientAuthor="Ana (ana@exemplu.ro)"
        onDenied={() => undefined}
      />,
    );

  test('a published note takes focus', async () => {
    const user = userEvent.setup();
    trainer(fakeCoaching({ me: ME, role: 'trainer' }));
    await user.type(box('note.label'), 'Coatele aproape');
    await user.click(screen.getByRole('button', { name: t('note.publish') }));
    const article = await screen.findByRole('article');
    expect(within(article).getByText('Coatele aproape')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(article));
  });

  test('"edit" focuses the composer with the note text', async () => {
    const user = userEvent.setup();
    trainer(
      fakeCoaching({
        me: ME,
        role: 'trainer',
        notes: [note({ sessionId: SESSION, trainerId: ME, body: 'Coatele aproape' })],
      }),
    );
    await user.click(await screen.findByRole('button', { name: rowName('note.editAction') }));
    expect(document.activeElement).toBe(box('note.label'));
    expect((document.activeElement as HTMLTextAreaElement).value).toBe('Coatele aproape');
  });
});

describe('preparation note dialogs focus', () => {
  const panel = (data: FakeCoaching) =>
    mount(<PreparationNotePanel data={data} accountId={ME} relationshipId={PAIR} />);
  const pinned = () =>
    fakeCoaching({
      me: ME,
      role: 'trainer',
      prep: [{ relationshipId: PAIR, body: 'Verifică genunchiul', updatedAt: NOW, revision: 1, hidden: false }],
    });

  test('a cancelled pin dialog gives focus back to "pin"', async () => {
    const user = userEvent.setup();
    panel(fakeCoaching({ me: ME, role: 'trainer' }));
    const pin = await screen.findByRole('button', { name: t('prep.pin') });
    await user.click(pin);
    const dialog = screen.getByRole('dialog', { name: t('prep.heading') });
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.click(within(dialog).getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(pin);
  });

  test('a cancelled delete confirmation gives focus back to "delete"', async () => {
    const user = userEvent.setup();
    panel(pinned());
    const remove = await screen.findByRole('button', { name: t('prep.delete') });
    await user.click(remove);
    const dialog = screen.getByRole('alertdialog', { name: t('prep.deleteConfirm') });
    await user.click(within(dialog).getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(document.activeElement).toBe(remove);
  });

  test('saving an edited cue gives focus back to "edit"', async () => {
    const user = userEvent.setup();
    panel(pinned());
    const edit = await screen.findByRole('button', { name: t('action.edit') });
    await user.click(edit);
    const dialog = screen.getByRole('dialog', { name: t('prep.heading') });
    await user.type(within(dialog).getByRole('textbox', { name: t('prep.text') }), ' stâng');
    await user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Verifică genunchiul stâng')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(edit));
  });

  test('a confirmed delete and its undo never leave focus on the page body', async () => {
    const user = userEvent.setup();
    panel(pinned());
    await user.click(await screen.findByRole('button', { name: t('prep.delete') }));
    const dialog = screen.getByRole('alertdialog', { name: t('prep.deleteConfirm') });
    await user.click(within(dialog).getByRole('button', { name: t('prep.delete') }));
    const title = screen.getByRole('heading', { level: 2, name: t('prep.heading') });
    await waitFor(() => expect(document.activeElement).toBe(title));
    await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));
    await screen.findByText('Verifică genunchiul');
    await waitFor(() => expect(document.activeElement).not.toBe(document.body));
  });
});
