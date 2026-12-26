// Audit batch B011 in the web coaching panels: a stale comment or note edit reads again and keeps the typed text beside
// the current one (P1-33, BR-020), and an unconfirmed delete or undo is retried with the same operation id (P4-07,
// BR-019).
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import type { ReactElement } from 'react';
import { clearPendingStore } from '@reps/backend';
import { t } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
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

const comment = {
  id: '7ec00000-0000-4000-8000-000000000001' as Uuid,
  sessionId: SESSION,
  clientId: ME,
  body: 'A mers greu',
  createdAt: NOW,
  editedAt: null,
  deletedAt: null,
  revision: 1,
};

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

describe('a stale edit', () => {
  test('a comment changed elsewhere: both texts are shown, and saving again names the current revision', async () => {
    const user = userEvent.setup();
    const data = fakeCoaching({ me: ME, role: 'client', comments: [{ ...comment }] });
    const edit = data.editSessionComment.bind(data);
    const sent: { baseRevision: number; operationId: OperationId }[] = [];
    data.editSessionComment = async (input, opts) => {
      sent.push({ baseRevision: input.baseRevision, operationId: opts.operationId });
      const row = data.comments[0];
      if (row && row.revision !== input.baseRevision) {
        return err({ kind: 'stale_revision', currentRevision: row.revision, current: { ...row } }) as never;
      }
      return edit(input, opts);
    };
    mount(clientPanel(data));
    await user.click(await screen.findByRole('button', { name: rowName('action.edit') }));
    const box = screen.getByRole('textbox', { name: t('comment.label') });
    await user.clear(box);
    await user.type(box, 'Textul meu');
    Object.assign(data.comments[0] ?? {}, { body: 'Text de pe alt dispozitiv', revision: 2 });
    await user.click(screen.getByRole('button', { name: t('comment.save') }));

    const conflict = await screen.findByRole('alert');
    expect(within(conflict).getByText('Text de pe alt dispozitiv')).toBeTruthy();
    expect(within(conflict).getByText('Textul meu')).toBeTruthy();
    expect((screen.getByRole('textbox', { name: t('comment.label') }) as HTMLTextAreaElement).value).toBe('Textul meu');

    await user.click(screen.getByRole('button', { name: t('conflict.reapply') }));
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull());
    expect(sent.map((s) => s.baseRevision)).toEqual([1, 2]);
    expect(sent[1]?.operationId).not.toBe(sent[0]?.operationId);
    expect(data.comments[0]?.body).toBe('Textul meu');
  });

  test('a note changed elsewhere: both texts are shown, and saving again names the current revision', async () => {
    const user = userEvent.setup();
    const data = fakeCoaching({
      me: ME,
      role: 'trainer',
      notes: [note({ sessionId: SESSION, trainerId: ME, body: 'Coatele aproape' })],
    });
    const edit = data.editSessionNote.bind(data);
    const revisions: number[] = [];
    data.editSessionNote = async (input, opts) => {
      revisions.push(input.baseRevision);
      const row = data.notes[0];
      if (row && row.revision !== input.baseRevision) {
        return err({ kind: 'stale_revision', currentRevision: row.revision, current: { ...row } }) as never;
      }
      return edit(input, opts);
    };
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
    await user.click(await screen.findByRole('button', { name: rowName('note.editAction') }));
    const box = screen.getByRole('textbox', { name: t('note.label') });
    await user.clear(box);
    await user.type(box, 'Textul meu');
    Object.assign(data.notes[0] ?? {}, { body: 'Text de pe alt dispozitiv', revision: 2 });
    await user.click(screen.getByRole('button', { name: t('note.saveEdit') }));

    const conflict = await screen.findByRole('alert');
    expect(within(conflict).getByText('Text de pe alt dispozitiv')).toBeTruthy();
    expect(within(conflict).getByText('Textul meu')).toBeTruthy();
    expect((screen.getByRole('textbox', { name: t('note.label') }) as HTMLTextAreaElement).value).toBe('Textul meu');

    await user.click(screen.getByRole('button', { name: t('conflict.reapply') }));
    await waitFor(() => expect(data.notes[0]?.body).toBe('Textul meu'));
    expect(revisions).toEqual([1, 2]);
  });
});

/** Answers `unconfirmed` to the first send of the chosen direction and records every operation id of it. */
function unconfirmedOnce<I, O extends { operationId: OperationId }, R>(
  send: (input: I, opts: O) => Promise<R>,
  matches: (input: I) => boolean,
) {
  const ids: OperationId[] = [];
  const wrapped = async (input: I, opts: O): Promise<R> => {
    if (!matches(input)) return send(input, opts);
    ids.push(opts.operationId);
    return ids.length === 1 ? (err({ kind: 'unconfirmed' }) as never) : send(input, opts);
  };
  return { wrapped, ids };
}

describe.each([
  ['delete', true],
  ['undo', false],
] as const)('an unconfirmed %s', (_name, removing) => {
  test('of a comment is retried with the same operation id', async () => {
    const user = userEvent.setup();
    const data = fakeCoaching({ me: ME, role: 'client', comments: [{ ...comment }] });
    const { wrapped, ids } = unconfirmedOnce(
      data.setSessionCommentDeleted.bind(data),
      (input) => input.deleted === removing,
    );
    data.setSessionCommentDeleted = wrapped;
    mount(clientPanel(data));
    await user.click(await screen.findByRole('button', { name: rowName('action.delete') }));
    if (!removing) await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('state.unconfirmed'));
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(ids).toHaveLength(2));
    expect(ids[1]).toBe(ids[0]);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  test('of a preparation note is retried with the same operation id', async () => {
    const user = userEvent.setup();
    const data = fakeCoaching({
      me: ME,
      role: 'trainer',
      prep: [{ relationshipId: PAIR, body: 'Verifică genunchiul', updatedAt: NOW, revision: 1, hidden: false }],
    });
    const { wrapped, ids } = unconfirmedOnce(
      data.setPreparationNoteHidden.bind(data),
      (input) => input.hidden === removing,
    );
    data.setPreparationNoteHidden = wrapped;
    mount(<PreparationNotePanel data={data} accountId={ME} relationshipId={PAIR} />);
    await user.click(await screen.findByRole('button', { name: t('prep.delete') }));
    const dialog = screen.getByRole('alertdialog', { name: t('prep.deleteConfirm') });
    await user.click(within(dialog).getByRole('button', { name: t('prep.delete') }));
    if (!removing) await user.click(await screen.findByRole('button', { name: t('action.undoDelete') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('state.unconfirmed'));
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(ids).toHaveLength(2));
    expect(ids[1]).toBe(ids[0]);
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });
});
