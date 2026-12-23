// What the screens need from the backend package, handed through the platform folder (ADR-032, Task 707): only
// src/platform imports @reps/backend (EN-5). One operation id per intended action (C-PL-02, BR-019) and the build's
// minimum-version check (C-PL-05, D-450).
import { newOperationId as backendOperationId } from '@reps/backend';
import type { OperationId } from '@reps/shared/ids';
import { ensureRandomUuid } from './random-uuid.ts';

export { checkClientVersion, resendPendingCommands, type CommandError } from '@reps/backend';

/**
 * A new operation id. The backend package makes it with `crypto.randomUUID`, which the phone's runtime may lack, so the
 * shim is ensured first (Task 708). Throws RandomUuidUnavailableError when the runtime has no secure randomness.
 */
export function newOperationId(): OperationId {
  ensureRandomUuid();
  return backendOperationId();
}
