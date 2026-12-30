// coaching data (C-CH-01..C-CH-11). Commands go through the command layer (C-PL-01: operation id, pending record, typed
// errors); reads go through the backend door under row-level security, so the database decides what each account
// reads (ADR-009): a note's client always, its author only while the session is readable (D-349, D-415); comments for
// a trainer only while the session is readable (BR-030); the cue for the pair's trainer only (BR-031). These reads pass
// the door's equality filter (G-026) for the asked session or pair, and keep the same filter on the device as a guard. Screens receive this
// interface; the find-it harness passes an in-memory implementation (ui-tests.md §2).
import { callFunction, query, readError, type ReadError as BackendReadError } from '@reps/backend';
import { runCommand, type CommandError, type RunOptions, overwrites } from '@reps/backend';
import type { Denied } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import type { CoachingError, PreparationNote, SessionComment, SessionNote, UnreadNoteCount } from '../model/types.ts';

export type ReadError = BackendReadError;
export type CommandOpts = Pick<RunOptions, 'operationId' | 'accountId'>;
type Answer<T> = Promise<Result<T, CommandError<CoachingError>>>;

export interface CoachingData {
  /** C-CH-03: oldest first; empty when nothing is readable. */
  listSessionNotes(input: { sessionId: Uuid }): Promise<Result<SessionNote[], ReadError>>;
  /** C-CH-24: how many notes are readable on each session, never their text; a session with none has no entry. */
  countSessionNotes(input: { sessionIds: ReadonlyArray<Uuid> }): Promise<Result<ReadonlyMap<Uuid, number>, ReadError>>;
  /** C-CH-01: a retry passes the same operation id (AC-F022-05). */
  publishSessionNote(
    input: { sessionId: Uuid; reviewedRevision: number; body: string },
    opts: CommandOpts,
  ): Answer<SessionNote>;
  /** C-CH-02. */
  editSessionNote(input: { noteId: Uuid; baseRevision: number; body: string }, opts: CommandOpts): Answer<SessionNote>;
  /** C-CH-13: the client's unread trainer notes per session (a note is unread until its display is recorded, D-463). */
  listUnreadNotes(): Promise<Result<UnreadNoteCount[], ReadError>>;
  /** C-CH-04: one event per note on the server; no operation id. */
  recordNoteDisplayed(input: { noteId: Uuid }): Promise<Result<void, Denied | ReadError>>;
  /** C-CH-08: oldest first; empty when not readable. The client also receives her deleted comments (Undo). */
  listSessionComments(input: { sessionId: Uuid }): Promise<Result<SessionComment[], ReadError>>;
  /** C-CH-05. */
  addSessionComment(input: { sessionId: Uuid; body: string }, opts: CommandOpts): Answer<SessionComment>;
  /** C-CH-06. */
  editSessionComment(
    input: { commentId: Uuid; baseRevision: number; body: string },
    opts: CommandOpts,
  ): Answer<SessionComment>;
  /** C-CH-07 delete (`deleted: true`) and its Undo (`deleted: false`). */
  setSessionCommentDeleted(
    input: { commentId: Uuid; baseRevision: number; deleted: boolean },
    opts: CommandOpts,
  ): Answer<SessionComment>;
  /** C-CH-11: the pinned cue of the pair, null when none (a client reads none, BR-031). */
  getPreparationNote(input: { relationshipId: Uuid }): Promise<Result<PreparationNote | null, ReadError>>;
  /** C-CH-09: base revision 0 = a new cue. */
  savePreparationNote(
    input: { relationshipId: Uuid; baseRevision: number; body: string },
    opts: CommandOpts,
  ): Answer<PreparationNote>;
  /** C-CH-10 unpin (`hidden: true`) and its Undo (`hidden: false`), D-348. */
  setPreparationNoteHidden(
    input: { relationshipId: Uuid; baseRevision: number; hidden: boolean },
    opts: CommandOpts,
  ): Answer<PreparationNote>;
}

type NoteRow = {
  id: Uuid;
  session_id: Uuid;
  trainer_id: AccountId;
  author_display_name: string | null;
  author_email: string;
  body: string;
  reviewed_revision: number;
  session_revision: number;
  workout_changed_after_note: boolean;
  first_published_at: Instant;
  edited_at: Instant | null;
  revision: number;
};
const NOTE_COLUMNS =
  'id, session_id, trainer_id, author_display_name, author_email, body, reviewed_revision, session_revision, ' +
  'workout_changed_after_note, first_published_at, edited_at, revision';
const toNote = (r: NoteRow): SessionNote => ({
  id: r.id,
  sessionId: r.session_id,
  trainerId: r.trainer_id,
  authorName: r.author_display_name,
  authorEmail: r.author_email,
  body: r.body,
  reviewedRevision: r.reviewed_revision,
  sessionRevision: r.session_revision,
  workoutChangedAfterNote: r.workout_changed_after_note,
  firstPublishedAt: r.first_published_at,
  editedAt: r.edited_at,
  revision: r.revision,
});

const COMMENT_COLUMNS =
  'id, sessionId:session_id, clientId:client_id, body, createdAt:created_at, editedAt:edited_at, deletedAt:deleted_at, revision';
const PREP_COLUMNS = 'relationshipId:relationship_id, body, updatedAt:updated_at, revision';

const byTime =
  <T>(at: (x: T) => string) =>
  (a: T, b: T) =>
    at(a) < at(b) ? -1 : at(a) > at(b) ? 1 : 0;

export const coachingData: CoachingData = {
  async listSessionNotes({ sessionId }) {
    const rows = await query<NoteRow>('coaching_session_notes_view', NOTE_COLUMNS, { session_id: sessionId });
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((r) => r.session_id === sessionId)
        .map(toNote)
        .sort(byTime((n) => n.firstPublishedAt)),
    );
  },
  async countSessionNotes({ sessionIds }) {
    const outcome = await callFunction('coaching_session_note_counts', { p_session_ids: sessionIds });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const rows = outcome.body as { sessionId: Uuid; noteCount: number }[] | null;
    return Array.isArray(rows)
      ? ok(new Map(rows.map((r) => [r.sessionId, r.noteCount] as const)))
      : err({ kind: 'unconfirmed' });
  },
  publishSessionNote({ sessionId, reviewedRevision, body }, opts) {
    return runCommand<SessionNote, CoachingError>(
      'coaching_publish_note',
      { p_session_id: sessionId, p_reviewed_revision: reviewedRevision, p_body: body },
      opts,
    );
  },
  editSessionNote({ noteId, baseRevision, body }, opts) {
    return runCommand<SessionNote, CoachingError>(
      'coaching_edit_note',
      { p_note_id: noteId, p_base_revision: baseRevision, p_body: body },
      { ...opts, overwrites: overwrites('note', noteId) },
    );
  },
  async listUnreadNotes() {
    const outcome = await callFunction('coaching_unread_note_counts', {});
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok?: boolean; value?: UnreadNoteCount[] } | null;
    return body?.ok === true && Array.isArray(body.value) ? ok(body.value) : err({ kind: 'unauthenticated' });
  },
  async recordNoteDisplayed({ noteId }) {
    const outcome = await callFunction('coaching_record_note_displayed', { p_note_id: noteId });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok?: boolean } | null;
    return body?.ok === true ? ok(undefined) : err({ kind: 'denied' });
  },
  async listSessionComments({ sessionId }) {
    const rows = await query<SessionComment>('coaching_session_comments', COMMENT_COLUMNS, { session_id: sessionId });
    if (!rows.ok) return err(readError(rows.error));
    return ok(rows.value.filter((c) => c.sessionId === sessionId).sort(byTime((c) => c.createdAt)));
  },
  addSessionComment({ sessionId, body }, opts) {
    return runCommand<SessionComment, CoachingError>(
      'coaching_add_comment',
      { p_session_id: sessionId, p_body: body },
      opts,
    );
  },
  editSessionComment({ commentId, baseRevision, body }, opts) {
    return runCommand<SessionComment, CoachingError>(
      'coaching_edit_comment',
      { p_comment_id: commentId, p_base_revision: baseRevision, p_body: body },
      { ...opts, overwrites: overwrites('comment', commentId) },
    );
  },
  setSessionCommentDeleted({ commentId, baseRevision, deleted }, opts) {
    return runCommand<SessionComment, CoachingError>(
      'coaching_set_comment_deleted',
      { p_comment_id: commentId, p_base_revision: baseRevision, p_deleted: deleted },
      opts,
    );
  },
  async getPreparationNote({ relationshipId }) {
    const rows = await query<Omit<PreparationNote, 'hidden'>>('coaching_preparation_notes', PREP_COLUMNS, {
      relationship_id: relationshipId,
    });
    if (!rows.ok) return err(readError(rows.error));
    const found = rows.value.find((r) => r.relationshipId === relationshipId);
    return ok(found ? { ...found, hidden: false } : null);
  },
  savePreparationNote({ relationshipId, baseRevision, body }, opts) {
    return runCommand<PreparationNote, CoachingError>(
      'coaching_save_prep_note',
      { p_relationship_id: relationshipId, p_base_revision: baseRevision, p_body: body },
      { ...opts, overwrites: overwrites('prep_note', relationshipId) },
    );
  },
  setPreparationNoteHidden({ relationshipId, baseRevision, hidden }, opts) {
    return runCommand<PreparationNote, CoachingError>(
      'coaching_set_prep_note_hidden',
      { p_relationship_id: relationshipId, p_base_revision: baseRevision, p_hidden: hidden },
      opts,
    );
  },
};
