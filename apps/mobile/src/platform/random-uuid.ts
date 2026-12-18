// `crypto.randomUUID()` for the phone (ADR-032, Tasks 707, 708 and 720; Question 178 answered: expo-crypto). The shared
// packages make operation ids and workout session ids with the web's `crypto.randomUUID()`, which the React Native
// runtime does not define. The id comes from expo-crypto's `randomUUID` (version 4, RFC 4122, the platform's secure
// random source); `ensureRandomUuid` only ever adds a global that is absent. Where no secure randomness exists it throws a
// typed error and never falls back to Math.random: an id that repeats would make two intended actions look like one
// retry (BR-019). UNVERIFIED on a device (Task 720 part 2: Hermes, iPhone and Android).
import { randomUUID as nativeRandomUuid } from 'expo-crypto';
import { logUnexpected } from '@reps/shared/logger';

type CryptoLike = { randomUUID?: () => string };

/** No secure random source in this runtime: nothing is sent without an operation id. */
export class RandomUuidUnavailableError extends Error {
  readonly code = 'random_uuid_unavailable';
  constructor() {
    super('random_uuid_unavailable');
    this.name = 'RandomUuidUnavailableError';
  }
}

/**
 * A new random uuid from expo-crypto.
 * @throws RandomUuidUnavailableError when the runtime has no secure randomness (logged by code).
 */
export function randomUuid(): string {
  try {
    const id = nativeRandomUuid();
    if (typeof id !== 'string' || id.length === 0) throw new Error('empty');
    return id;
  } catch {
    logUnexpected({ source: 'platform.random-uuid', code: 'random_uuid_unavailable' });
    throw new RandomUuidUnavailableError();
  }
}

/**
 * Defines `globalThis.crypto.randomUUID` (from expo-crypto) when the runtime lacks it, for code that calls the global;
 * safe to call more than once.
 * @throws RandomUuidUnavailableError when the runtime has no secure randomness, or `crypto` cannot be extended.
 */
export function ensureRandomUuid(): void {
  const scope = globalThis as { crypto?: CryptoLike };
  const existing = scope.crypto;
  if (typeof existing?.randomUUID === 'function') return;
  randomUuid(); // fails here, typed and logged, when there is no secure source
  try {
    if (typeof existing === 'object' && existing !== null) {
      existing.randomUUID = randomUuid;
    } else {
      Object.defineProperty(globalThis, 'crypto', { value: { randomUUID: randomUuid }, configurable: true });
    }
  } catch {
    logUnexpected({ source: 'platform.random-uuid', code: 'random_uuid_unavailable' });
    throw new RandomUuidUnavailableError();
  }
  if (typeof (globalThis as { crypto?: CryptoLike }).crypto?.randomUUID !== 'function') {
    logUnexpected({ source: 'platform.random-uuid', code: 'random_uuid_unavailable' });
    throw new RandomUuidUnavailableError();
  }
}
