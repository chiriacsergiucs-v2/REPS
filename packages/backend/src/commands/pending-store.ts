// Per-tab pending-command store (G-027, RV3-005; ADR-010, C-PL-01, C-PL-02). A command whose result is Unconfirmed (or
// refused as `unauthenticated`) keeps its operation id in memory, so when the user retries the same intended action,
// even from a form that was closed and opened again, the SAME id is resent and the server keeps one record (BR-019).
// The store is module state of the tab: it is not persisted (C-PL-04 persists the command itself for the next launch)
// and holds an id and a payload fingerprint only, never a log entry. A different payload is a different intent and
// gets a new id, because the server answers `operation_conflict` for one id with two payloads.
import type { OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { newOperationId, type CommandError } from './operation-id.ts';

type Held = { operationId: OperationId; fingerprint: string };
const held = new Map<string, Held>();

/** Fields that do not belong to the intent (a timer reading changes on every attempt). */
const VOLATILE = new Set(['elapsedMs']);

/** The stable text of a payload; the same intent gives the same text. */
export function fingerprintOf(payload: unknown): string {
  return JSON.stringify(payload, (key, value: unknown) => (VOLATILE.has(key) ? undefined : value)) ?? 'null';
}

/** The key of one intended action: the account, the command and what it acts on. */
export function pendingKey(...parts: readonly string[]): string {
  return parts.join('|');
}

/** The id to send: the held one when the payload is the same intent, else a new one (not yet held). */
export function operationIdFor(key: string, payload: unknown): OperationId {
  const current = held.get(key);
  return current && current.fingerprint === fingerprintOf(payload) ? current.operationId : newOperationId();
}

/** Keeps the id after a result that is not definitive; forgets it after any other result. */
export function settlePending(key: string, payload: unknown, operationId: OperationId, kind: string | null): void {
  if (kind === 'unconfirmed' || kind === 'unauthenticated') {
    held.set(key, { operationId, fingerprint: fingerprintOf(payload) });
  } else if (kind !== 'offline' && kind !== 'storage_unavailable') held.delete(key); // neither sent anything: the held id stays valid
}

/** True while a command of this key waits for a definitive answer. */
export function hasPending(key: string): boolean {
  return held.has(key);
}

/** Tests and sign-out: drops every held id. */
export function clearPendingStore(): void {
  held.clear();
}

/**
 * Runs `send` with the held id for this intent (or a new one) and keeps or forgets the id by the result. Use it for
 * every food command a user can retry.
 */
export async function runWithPending<T, E extends { kind: string }>(
  key: string,
  payload: unknown,
  send: (operationId: OperationId) => Promise<Result<T, CommandError<E>>>,
): Promise<Result<T, CommandError<E>>> {
  const operationId = operationIdFor(key, payload);
  const result = await send(operationId);
  settlePending(key, payload, operationId, result.ok ? null : result.error.kind);
  return result;
}
