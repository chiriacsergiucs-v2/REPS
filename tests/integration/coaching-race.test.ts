// A note publication racing a revocation on the local stack (WP-055; test-matrix.md S3; G-055). coaching_notes.sql
// proves the two sequential orders on one connection; here the client's revocation and the trainer's publication are
// sent at the same time as separate HTTP requests, which the REST server runs on separate database connections.
// T-228 (BR-023, BR-024, D-432): the publication locks the relationship `for share` before it decides, and the grant
// change locks it `for update`, so every round ends in one of two orders: published before the revocation (the note
// carries the shared grant version the revocation then replaced) or denied after it (no note row). Never a note
// published under the revoked grant. Runs only with `pnpm test:integration` after `supabase start` (CI S3).
// Synthetic accounts and one pair only (FX-01, FX-02).
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, test } from 'vitest';
import {
  call,
  exercise,
  giveConsent,
  newAccount,
  rows,
  sessionPayload,
  stackConfigured,
  type Account,
} from './stack.ts';

const ROUNDS = 6;
let trainer: Account;
let client: Account;
let relationshipId = '';
let sessionId = '';

type Grant = { id: string; version: number; state: string };
type Note = { id: string; grant_version_id: string };

beforeAll(async () => {
  expect(stackConfigured(), 'VITE_BACKEND_URL and VITE_BACKEND_PUBLISHABLE_KEY from supabase status').toBe(true);
  [trainer, client] = await Promise.all([newAccount('t228-trainer'), newAccount('t228-client')]);
  await Promise.all([giveConsent(trainer), giveConsent(client)]);

  const invitation = await call(trainer, 'consent_create_invitation', { p_operation_id: randomUUID(), p_label: 'C' });
  if (!invitation.ok) throw new Error(`invitation refused (${invitation.error.kind})`);
  const accepted = await call(client, 'consent_accept_invitation', {
    p_operation_id: randomUUID(),
    p_token: invitation.value.token,
    p_code: null,
    p_share_workouts: true,
    p_share_nutrition: false,
  });
  if (!accepted.ok) throw new Error(`acceptance refused (${accepted.error.kind})`);
  relationshipId = accepted.value.relationshipId as string;

  const session = sessionPayload(await exercise(client, 'Ramat cu haltera'), '2026-12-08', 1);
  const finished = await call(client, 'strength_finish_session', { p_operation_id: randomUUID(), p_session: session });
  if (!finished.ok) throw new Error(`finish refused (${finished.error.kind})`);
  sessionId = session.id;
});

async function workoutGrants(): Promise<Grant[]> {
  return rows<Grant>(client, 'consent_grant_versions', 'id, version, state', {
    relationship_id: relationshipId,
    category: 'workouts',
  });
}

describe('a note publication racing a revocation on two connections', () => {
  test('T-228 every round ends published-before or denied-after, never published-after', async () => {
    for (let round = 1; round <= ROUNDS; round += 1) {
      const grants = await workoutGrants();
      const current = grants.reduce((a, b) => (b.version > a.version ? b : a));
      expect(current.state, `round ${round} starts shared`).toBe('shared');

      const publishOperation = randomUUID();
      const [revoked, published] = await Promise.all([
        call(client, 'consent_change_grant', {
          p_operation_id: randomUUID(),
          p_relationship_id: relationshipId,
          p_category: 'workouts',
          p_state: 'not_shared',
          p_base_version: current.version,
        }),
        call(trainer, 'coaching_publish_note', {
          p_operation_id: publishOperation,
          p_session_id: sessionId,
          p_reviewed_revision: 1,
          p_body: `Nota ${round}`,
        }),
      ]);
      expect(revoked).toMatchObject({ ok: true, value: { version: current.version + 1, state: 'not_shared' } });

      // The client always reads her notes (F-021 A2), so she sees whether this publication stored a row.
      const stored = await rows<Note>(client, 'coaching_session_notes', 'id, grant_version_id', {
        publish_operation_id: publishOperation,
      });
      if (published.ok) {
        expect(stored, `round ${round} one note row`).toHaveLength(1);
        // Published before: the note carries the shared version the revocation replaced.
        expect(stored[0]?.grant_version_id, `round ${round} the note's grant is the shared one`).toBe(current.id);
      } else {
        expect(published, `round ${round} the publication is denied`).toEqual({ ok: false, error: { kind: 'denied' } });
        expect(stored, `round ${round} no note row`).toHaveLength(0);
      }

      // After the revocation, the next publication is denied and stores nothing (BR-024).
      const after = await call(trainer, 'coaching_publish_note', {
        p_operation_id: randomUUID(),
        p_session_id: sessionId,
        p_reviewed_revision: 1,
        p_body: 'După revocare',
      });
      expect(after, `round ${round} the next publication is denied`).toEqual({ ok: false, error: { kind: 'denied' } });

      // The client shares workouts again for the next round.
      const shared = await call(client, 'consent_change_grant', {
        p_operation_id: randomUUID(),
        p_relationship_id: relationshipId,
        p_category: 'workouts',
        p_state: 'shared',
        p_base_version: current.version + 1,
      });
      expect(shared).toMatchObject({ ok: true, value: { state: 'shared' } });
    }

    // Every note the client holds was published under a shared grant version.
    const grants = await workoutGrants();
    const notes = await rows<Note>(client, 'coaching_session_notes', 'id, grant_version_id', { session_id: sessionId });
    for (const note of notes) {
      expect(grants.find((g) => g.id === note.grant_version_id)?.state).toBe('shared');
    }
  });
});

// The trainer's other writes under the same lock order (D-432; BR-023; audit P6-02). The revocation and the write are
// sent together: each round ends written-before or denied-after. The race window is narrow, so a pass does not prove the
// lock on its own.
describe('a trainer write racing a revocation on two connections', () => {
  async function current(category: string): Promise<Grant> {
    const grants = await rows<Grant>(client, 'consent_grant_versions', 'id, version, state', {
      relationship_id: relationshipId,
      category,
    });
    return grants.reduce((a, b) => (b.version > a.version ? b : a));
  }

  async function setGrant(category: string, state: string) {
    const grant = await current(category);
    if (grant.state === state) return;
    const changed = await call(client, 'consent_change_grant', {
      p_operation_id: randomUUID(),
      p_relationship_id: relationshipId,
      p_category: category,
      p_state: state,
      p_base_version: grant.version,
    });
    expect(changed).toMatchObject({ ok: true, value: { state } });
  }

  async function race(category: string, write: () => ReturnType<typeof call>) {
    for (let round = 1; round <= ROUNDS; round += 1) {
      await setGrant(category, 'shared');
      const [, written] = await Promise.all([setGrant(category, 'not_shared'), write()]);
      if (!written.ok) expect(written.error.kind, `round ${round}`).toBe('denied');
      expect(await write(), `round ${round} denied after the revocation`).toEqual({
        ok: false,
        error: { kind: 'denied' },
      });
    }
  }

  test('a trainer goal is denied once the nutrition grant is revoked', async () => {
    await race('nutrition', () =>
      call(trainer, 'food_set_trainer_goal', {
        p_operation_id: randomUUID(),
        p_client_id: client.id,
        p_input: { effectiveFrom: '2026-12-08', energy: { value: 2000, unit: 'kcal' } },
      }),
    );
  });

  test('a note edit is denied once the workouts grant is revoked', async () => {
    await setGrant('workouts', 'shared');
    const published = await call(trainer, 'coaching_publish_note', {
      p_operation_id: randomUUID(),
      p_session_id: sessionId,
      p_reviewed_revision: 1,
      p_body: 'Nota',
    });
    if (!published.ok) throw new Error(`publication refused (${published.error.kind})`);
    const [note] = await rows<{ id: string; revision: number }>(client, 'coaching_session_notes', 'id, revision', {
      id: published.value.id as string,
    });
    if (!note) throw new Error('note not stored');
    let revision = note.revision;
    await race('workouts', async () => {
      const edited = await call(trainer, 'coaching_edit_note', {
        p_operation_id: randomUUID(),
        p_note_id: note.id,
        p_base_revision: revision,
        p_body: 'Nota noua',
      });
      if (edited.ok) revision += 1;
      return edited;
    });
  });
});
