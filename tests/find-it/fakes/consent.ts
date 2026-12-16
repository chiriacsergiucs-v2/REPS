// In-memory consent `data/` (ui-tests.md §2 rule 1): the same ConsentData interface as production, holding
// invitations, connections and grant versions as the server would, with the same answers for the same cases. Every
// call is recorded with its name and arguments, so a test can check what would have left the device (M-backend,
// M-net): the fake is the network layer of the find-it tests. `gate` holds a grant change unanswered (D-322 "Change
// requested"); `answer` overrides one command's next answer (failure, stale, gone).
import type {
  Category,
  ConsentData,
  Connection,
  GrantState,
  GrantVersion,
  InvitationSecret,
  PendingInvitation,
} from '../../../apps/web/src/domains/consent/index.ts';
import { normalizeCode } from '../../../apps/web/src/domains/consent/index.ts';
import { err, ok, type Result } from '../../../apps/web/src/shared/result.ts';
import type { AccountId, Uuid } from '../../../apps/web/src/shared/ids.ts';
import type { Instant } from '../../../apps/web/src/shared/time.ts';

export const ALEX = {
  id: '0c0c0c0c-0000-4000-8000-00000000a1e0' as AccountId,
  name: 'Alex',
  email: 'alex@exemplu.ro',
};
/** A valid 43-character base64url token and a code of the fake's first invitation. */
export const TOKEN = 'Tk3n_AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-a';
export const CODE = 'K7Q4MZX2PA';

export type FakeInvitation = {
  id: Uuid;
  trainerId: AccountId;
  trainerName: string | null;
  trainerEmail: string;
  label: string;
  token: string;
  code: string;
  status: 'pending' | 'accepted' | 'cancelled' | 'replaced';
  issuedAt: Instant;
  reissueCount: number;
  revision: number;
  /** Seven days after issue (D-462); null never expires. */
  expiresAt: Instant | null;
};

export type Call = { name: string; args: unknown };

export interface FakeConsent extends ConsentData {
  calls: Call[];
  /** The signed-in account the fake answers for. */
  me: AccountId;
  invitations: FakeInvitation[];
  connections: Connection[];
  history: GrantVersion[];
  /** While set, changeGrant waits for it before answering. */
  gate: Promise<void> | null;
  /** The next answer of a command, by name, instead of the computed one. */
  answer: Map<string, Result<unknown, unknown>>;
  /** Every request answers `offline`. */
  offline: boolean;
  /** The server clock the fake derives validity and expiry from (M-clock). */
  now: Instant;
}

let seq = 0;
const uuid = (): Uuid => `00000000-0000-4000-8000-${String((seq += 1)).padStart(12, '0')}` as Uuid;

export function invitation(over: Partial<FakeInvitation> = {}): FakeInvitation {
  return {
    id: uuid(),
    trainerId: ALEX.id,
    trainerName: ALEX.name,
    trainerEmail: ALEX.email,
    label: 'Ana – luni/joi',
    token: TOKEN,
    code: CODE,
    status: 'pending',
    issuedAt: '2026-12-06T09:00:00.000Z' as Instant,
    reissueCount: 0,
    revision: 1,
    expiresAt: null,
    ...over,
  };
}

export function connection(me: AccountId, over: Partial<Connection> = {}): Connection {
  return {
    relationshipId: uuid(),
    myPosition: 'client',
    clientId: me,
    trainerId: ALEX.id,
    clientName: null,
    clientEmail: 'ana@example.test',
    clientLabel: null,
    trainerName: ALEX.name,
    trainerEmail: ALEX.email,
    acceptedAt: '2026-12-07T09:00:00.000Z' as Instant,
    grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
    ...over,
  };
}

export function fakeConsent(options: { me?: AccountId; invitations?: FakeInvitation[] } = {}): FakeConsent {
  const fake: FakeConsent = {
    calls: [],
    me: options.me ?? ('0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId),
    invitations: options.invitations ?? [],
    connections: [],
    history: [],
    gate: null,
    answer: new Map(),
    offline: false,
    now: '2026-12-08T10:00:00.000Z' as Instant,
    async createInvitation(input, opts) {
      fake.calls.push({ name: 'createInvitation', args: input });
      const override = take('createInvitation');
      if (override) return override as never;
      if (fake.offline) return err({ kind: 'offline' });
      if (input.label.trim() === '') return err({ kind: 'invalid', field: 'label', code: 'empty' });
      const row = invitation({
        trainerId: opts.accountId,
        label: input.label.trim(),
        token: newToken(),
        code: newCode(),
        issuedAt: fake.now,
        expiresAt: afterSevenDays(fake.now),
      });
      fake.invitations.push(row);
      return ok({ invitationId: row.id, token: row.token, code: row.code });
    },
    async reissueInvitation(input) {
      fake.calls.push({ name: 'reissueInvitation', args: input });
      const override = take('reissueInvitation');
      if (override) return override as never;
      const row = fake.invitations.find((i) => i.id === input.invitationId);
      if (!row) return err({ kind: 'not_found' });
      if (row.status !== 'pending') return err({ kind: 'invalid', field: 'status', code: 'not_pending' });
      if (row.revision !== input.baseRevision) {
        return err({ kind: 'stale_revision', currentRevision: row.revision, current: { status: row.status } });
      }
      row.status = 'replaced';
      const next = invitation({ ...row, id: uuid(), token: newToken(), code: newCode(), status: 'pending' });
      next.reissueCount = row.reissueCount + 1;
      next.revision = 1;
      next.issuedAt = fake.now;
      next.expiresAt = afterSevenDays(fake.now);
      fake.invitations.push(next);
      return ok({ invitationId: next.id, token: next.token, code: next.code });
    },
    async cancelInvitation(input) {
      fake.calls.push({ name: 'cancelInvitation', args: input });
      const override = take('cancelInvitation');
      if (override) return override as never;
      const row = fake.invitations.find((i) => i.id === input.invitationId);
      if (!row) return err({ kind: 'not_found' });
      if (row.status !== 'pending') return err({ kind: 'invalid', field: 'status', code: 'not_pending' });
      row.status = 'cancelled';
      return ok(undefined);
    },
    async previewInvitation(secret) {
      fake.calls.push({ name: 'previewInvitation', args: secret });
      if (fake.offline) return err({ kind: 'offline' });
      const row = find(secret);
      if (!row || row.status !== 'pending') return err({ kind: 'invitation_invalid' });
      if (expired(row)) return err({ kind: 'invitation_expired' });
      if (row.trainerId === fake.me) return err({ kind: 'own_invitation' });
      return ok({
        trainerDisplayName: row.trainerName,
        trainerEmail: row.trainerEmail,
        alreadyConnected: fake.connections.some((c) => c.clientId === fake.me && c.trainerId === row.trainerId),
      });
    },
    async acceptInvitation(input) {
      fake.calls.push({ name: 'acceptInvitation', args: input });
      const override = take('acceptInvitation');
      if (override) return override as never;
      if (fake.offline) return err({ kind: 'offline' });
      const row = find(input.secret);
      if (!row || row.status !== 'pending') return err({ kind: 'invitation_invalid' });
      if (expired(row)) return err({ kind: 'invitation_expired' });
      if (row.trainerId === fake.me) return err({ kind: 'own_invitation' });
      if (fake.connections.some((c) => c.clientId === fake.me && c.trainerId === row.trainerId)) {
        return err({ kind: 'already_connected' });
      }
      const state = (b: boolean): GrantState => (b ? 'shared' : 'not_shared');
      const c = connection(fake.me, {
        trainerId: row.trainerId,
        trainerName: row.trainerName,
        trainerEmail: row.trainerEmail,
        grants: {
          workouts: { state: state(input.share.workouts), version: 1 },
          nutrition: { state: state(input.share.nutrition), version: 1 },
        },
      });
      fake.connections.push(c);
      row.status = 'accepted';
      return ok({
        relationshipId: c.relationshipId,
        workouts: c.grants.workouts.state,
        nutrition: c.grants.nutrition.state,
      });
    },
    async listPendingInvitations() {
      fake.calls.push({ name: 'listPendingInvitations', args: null });
      if (fake.offline) return err({ kind: 'offline' });
      return ok(
        fake.invitations
          .filter((i) => i.trainerId === fake.me && i.status === 'pending')
          .map((i): PendingInvitation => ({
            id: i.id,
            label: i.label,
            issuedAt: i.issuedAt,
            reissueCount: i.reissueCount,
            revision: i.revision,
            expiresAt: i.expiresAt,
            validity: expired(i) ? 'expired' : 'valid',
          })),
      );
    },
    async listMyConnections() {
      fake.calls.push({ name: 'listMyConnections', args: null });
      if (fake.offline) return err({ kind: 'offline' });
      return ok(fake.connections.filter((c) => c.clientId === fake.me || c.trainerId === fake.me).map(clone));
    },
    async getConnection({ relationshipId }) {
      fake.calls.push({ name: 'getConnection', args: { relationshipId } });
      if (fake.offline) return err({ kind: 'offline' });
      const c = fake.connections.find(
        (x) => x.relationshipId === relationshipId && (x.clientId === fake.me || x.trainerId === fake.me),
      );
      return c ? ok(clone(c)) : err({ kind: 'not_found' });
    },
    async changeGrant(input) {
      fake.calls.push({ name: 'changeGrant', args: input });
      if (fake.gate) await fake.gate;
      const override = take('changeGrant');
      if (override) return override as never;
      if (fake.offline) return err({ kind: 'offline' });
      const c = fake.connections.find((x) => x.relationshipId === input.relationshipId);
      if (!c || c.clientId !== fake.me) return err({ kind: 'denied' });
      const current = c.grants[input.category];
      if (current.version !== input.baseVersion) {
        return err({ kind: 'stale_revision', currentVersion: current.version, currentState: current.state });
      }
      if (current.state === input.state) return ok({ version: current.version, state: current.state });
      c.grants[input.category] = { state: input.state, version: current.version + 1 };
      fake.history.push({
        id: uuid(),
        category: input.category,
        version: current.version + 1,
        state: input.state,
        changedAt: '2026-12-08T10:02:00.000Z' as Instant,
      });
      return ok(c.grants[input.category]);
    },
    async getGrantHistory({ relationshipId }) {
      fake.calls.push({ name: 'getGrantHistory', args: { relationshipId } });
      if (fake.offline) return err({ kind: 'offline' });
      return ok([...fake.history].reverse());
    },
  };

  function expired(row: FakeInvitation): boolean {
    return row.expiresAt !== null && row.expiresAt <= fake.now;
  }
  function take(name: string): Result<unknown, unknown> | undefined {
    const a = fake.answer.get(name);
    fake.answer.delete(name);
    return a;
  }
  function find(secret: InvitationSecret): FakeInvitation | undefined {
    return 'token' in secret
      ? fake.invitations.find((i) => i.token === secret.token)
      : fake.invitations.find((i) => i.code === normalizeCode(secret.code));
  }
  return fake;
}

const clone = (c: Connection): Connection => ({
  ...c,
  grants: { workouts: { ...c.grants.workouts }, nutrition: { ...c.grants.nutrition } },
});

let n = 0;
function newToken(): string {
  n += 1;
  return `NewTok_${String(n).padStart(36, '0')}`;
}
function newCode(): string {
  n += 1;
  return `ABCDE${String(n).padStart(5, '0')}`.slice(0, 10);
}

/** Seeds the history with the acceptance versions of a connection (version 1 of each category). */
export function seedHistory(fake: FakeConsent, c: Connection): void {
  for (const category of ['workouts', 'nutrition'] as Category[]) {
    fake.history.push({
      id: uuid(),
      category,
      version: 1,
      state: c.grants[category].state,
      changedAt: '2026-12-07T09:00:00.000Z' as Instant,
    });
  }
}

/** D-462: an invitation lasts seven days from issue. */
export function afterSevenDays(from: Instant): Instant {
  return new Date(new Date(from).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString() as Instant;
}
