// `crypto.randomUUID()` for the phone (ADR-032, Tasks 707 and 708). The shared packages make operation ids and workout
// session ids with the web's `crypto.randomUUID()`, which the React Native runtime may not define. When it is missing this
// adds one built from `crypto.getRandomValues` (version 4, RFC 4122). It only ever adds a global that is absent. Where no
// secure randomness exists it throws a typed error and never falls back to Math.random: an id that repeats would make two
// intended actions look like one retry (BR-019). UNVERIFIED on a device (Hermes, Task 722).
import { logUnexpected } from '@ritm/shared/logger';

type CryptoLike = { randomUUID?: () => string; getRandomValues?: (bytes: Uint8Array) => Uint8Array };

/** No secure random source in this runtime: nothing is sent without an operation id. */
export class RandomUuidUnavailableError extends Error {
  readonly code = 'random_uuid_unavailable';
  constructor() {
    super('random_uuid_unavailable');
    this.name = 'RandomUuidUnavailableError';
  }
}

function uuid4(getRandomValues: (bytes: Uint8Array) => Uint8Array): string {
  const bytes = getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0'));
  return `${hex.slice(0, 4).join('')}-${hex.slice(4, 6).join('')}-${hex.slice(6, 8).join('')}-${hex.slice(8, 10).join('')}-${hex.slice(10).join('')}`;
}

/**
 * Defines `globalThis.crypto.randomUUID` when the runtime lacks it; safe to call more than once.
 * @throws RandomUuidUnavailableError when the runtime has no `crypto.getRandomValues` (logged by code).
 */
export function ensureRandomUuid(): void {
  const scope = globalThis as { crypto?: CryptoLike };
  const existing = scope.crypto;
  if (typeof existing?.randomUUID === 'function') return;
  const source = existing?.getRandomValues;
  if (typeof existing !== 'object' || existing === null || typeof source !== 'function') {
    logUnexpected({ source: 'platform.random-uuid', code: 'random_uuid_unavailable' });
    throw new RandomUuidUnavailableError();
  }
  try {
    existing.randomUUID = () => uuid4((bytes) => source.call(existing, bytes));
  } catch {
    logUnexpected({ source: 'platform.random-uuid', code: 'random_uuid_unavailable' });
    throw new RandomUuidUnavailableError();
  }
}

/**
 * A new random uuid: ensures the shim, then asks the runtime. This is the id source `setupPlatform` hands to
 * `@ritm/backend` (`setUuidSource`), shared by operation ids and the strength domain's session ids (Task 748).
 * @throws RandomUuidUnavailableError when the runtime has no secure randomness.
 */
export function randomUuid(): string {
  ensureRandomUuid();
  return (globalThis as { crypto: { randomUUID(): string } }).crypto.randomUUID();
}
