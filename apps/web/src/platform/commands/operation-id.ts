import type { DeviceStoreError } from '../device-store/index.ts';
import type { CommonCommandError, Invalid } from '../../shared/errors.ts';
import type { OperationId } from '../../shared/ids.ts';

/** C-PL-02: one id per intended action (BR-019). */
export function newOperationId(): OperationId {
  return crypto.randomUUID() as OperationId;
}

/**
 * Everything a command can answer: the server's own errors `E`, the common kinds, a mapped SQLSTATE (`Invalid` with an
 * unknown field, D-437), and `storage_unavailable` when the command could not be recorded on the device and so was not
 * sent (C-PL-04; the screen says so).
 */
export type CommandError<E> = E | CommonCommandError | Invalid | DeviceStoreError;
