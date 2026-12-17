// Error kinds common to every command and query (contracts.md §1, ADR-012). Each kind maps to a copy key in the
// container that shows it (QG-15).
export type Unauthenticated = { kind: 'unauthenticated' };
/** Writes only; reads return no rows (D-424). */
export type Denied = { kind: 'denied' };
/** Absent or not readable, indistinguishable (D-424). */
export type NotFound = { kind: 'not_found' };
export type Invalid<F extends string = string> = { kind: 'invalid'; field: F; code: string };
/** BR-020. Every edit carries a base revision; a missing base is Invalid<'baseRevision'> (D-431). */
export type StaleRevision<C> = { kind: 'stale_revision'; currentRevision: number; current: C };
/** BR-019. */
export type OperationConflict = { kind: 'operation_conflict' };
/** Request sent, no acknowledgement (D-317). */
export type Unconfirmed = { kind: 'unconfirmed' };
/** Not sent: the device reports no connection (D-317). */
export type Offline = { kind: 'offline' };
export type Transport = Unconfirmed | Offline;
/** D-494: a journal write without a current health consent; nothing was stored and no receipt was written. */
export type ConsentRequired = { kind: 'consent_required' };
export type CommonCommandError = Unauthenticated | OperationConflict | ConsentRequired | Transport;
