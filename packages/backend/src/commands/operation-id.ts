import type { DeviceStoreError } from '@ritm/device';
import type { CommonCommandError, Invalid } from '@ritm/shared/errors';
import type { OperationId } from '@ritm/shared/ids';

let uuidSource: () => string = () => crypto.randomUUID();

/**
 * The one source of random ids for operation ids and the strength domain's workout session ids. The web keeps the default
 * (`crypto.randomUUID`); the phone's platform folder hands over a source that adds the missing function and throws a typed
 * error when the runtime has no secure randomness (Task 748). The source may throw; the callers answer with a typed value.
 */
export function setUuidSource(source: () => string): void {
  uuidSource = source;
}

/** C-PL-02: one id per intended action (BR-019). Throws when the runtime has no secure random source. */
export function newOperationId(): OperationId {
  return uuidSource() as OperationId;
}

/** A new random uuid from the same source (the strength draft's session id, C-ST-04). Throws like `newOperationId`. */
export function newUuid(): string {
  return uuidSource();
}

/**
 * Everything a command can answer: the server's own errors `E`, the common kinds, a mapped SQLSTATE (`Invalid` with an
 * unknown field, D-437), and `storage_unavailable` when the command could not be recorded on the device and so was not
 * sent (C-PL-04; the screen says so).
 */
export type CommandError<E> = E | CommonCommandError | Invalid | DeviceStoreError;
