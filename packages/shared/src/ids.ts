// Branded identifiers (contracts.md §1). A brand is a compile-time tag only; values are plain strings.
import { err, ok, type Result } from './result.ts';

export type Brand<T, B extends string> = T & { readonly __brand: B };
export type Uuid = Brand<string, 'Uuid'>;
export type AccountId = Brand<Uuid, 'AccountId'>;
/** One per intended action (BR-019). */
export type OperationId = Brand<Uuid, 'OperationId'>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** Accepts a lowercase RFC 9562 UUID string; anything else is `not_a_uuid` (input is never repaired, ADR-012). */
export function parseUuid(raw: string): Result<Uuid, 'not_a_uuid'> {
  return UUID.test(raw) ? ok(raw as Uuid) : err('not_a_uuid');
}
