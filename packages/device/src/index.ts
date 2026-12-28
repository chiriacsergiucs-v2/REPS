// The same-device store as a port (C-PL-03, C-PL-04; ADR-010, ADR-032): the record types and the interfaces of the
// account draft stores and the pending-command store. This package holds no storage. A client registers its
// implementation once at start-up with `registerDeviceStore` (the web app registers IndexedDB, apps/web/src/platform/
// device-store). Until one is registered every call answers `storage_unavailable`, the same typed error a device
// without storage gives (QG-15), so nothing is written and nothing is read.
import { err, type Result } from '@reps/shared/result';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

export type StorageUnavailable = { kind: 'storage_unavailable' };
export type Unreadable = { kind: 'unreadable'; raw: unknown };
export type DeviceStoreError = StorageUnavailable;
export type DraftStoreError = Unreadable | StorageUnavailable;

/** C-PL-04 record (contracts.md §1). */
export type PendingCommand = {
  accountId: AccountId;
  operationId: OperationId;
  name: string;
  input: unknown;
  createdAt: Instant;
  /** What the command overwrites; a newer command of the same target removes this record (BR-019). */
  overwrites?: string;
  /** The kind of the server's refusal when the command was resent at launch: kept without its input, never sent again. */
  refused?: string;
};

/** The minimum a stored draft carries: its owning account (the key). The content belongs to `strength`. */
export type StoredDraft = { accountId: AccountId };

/** One record per account in one store: the reader and owner pattern of C-PL-03, shared by every same-device draft. */
export interface AccountDraftStore {
  /**
   * The account's draft, `null` when there is none. `parse` is the owner's reader; a record it cannot read comes
   * back as `unreadable` with the raw value, and stays on the device.
   */
  get<D extends StoredDraft>(
    accountId: AccountId,
    parse?: (raw: Record<string, unknown>) => D | null,
  ): Promise<Result<D | null, DraftStoreError>>;
  /** Resolves after the record is durably on the device (T-082); a full replace of the account's record. */
  put<D extends StoredDraft>(draft: D): Promise<Result<D, StorageUnavailable>>;
  remove(accountId: AccountId): Promise<Result<null, StorageUnavailable>>;
}

/** C-PL-04: commands waiting for a definitive answer, keyed by operation id, listed per account. */
export interface PendingCommandStore {
  put(command: PendingCommand): Promise<Result<PendingCommand, StorageUnavailable>>;
  remove(operationId: OperationId): Promise<Result<null, StorageUnavailable>>;
  /** Oldest first; a record that cannot be read is skipped here and kept on the device. */
  list(accountId: AccountId): Promise<Result<PendingCommand[], StorageUnavailable>>;
}

/** What a client implements: every same-device store this app has. */
export interface DeviceStore {
  /** C-PL-03: one workout draft per account; explicit discard or a server-confirmed finish only (ADR-010). */
  draftStore: AccountDraftStore;
  /** C-PL-03 for the import wizard's draft (G-075, D-453): removed when the import is sent and at sign-out. */
  importDraftStore: AccountDraftStore;
  /** C-PL-03 for the answered result of an import resent at launch (G-133, D-472): kept until the owner has seen it. */
  importResultStore: AccountDraftStore;
  /**
   * C-PL-03 for the last known dashboard layouts of an account (F-098, ADR-033 decision 6, Task 758): a cache so the
   * home renders at once; the server copy wins. It holds widget types, sizes and ids only, no journal content.
   */
  layoutStore: AccountDraftStore;
  /**
   * The device-only settings of an account (F-124, Task 229, ADR-010 revision 2026-12-24): the accent choice. One record
   * per account, so another account never inherits it; never sent to the server.
   */
  settingsStore: AccountDraftStore;
  /**
   * The age and sex a person chose for the EFSA reference values (Task 933), one record per account. Never sent to the
   * server; removed at sign-out.
   */
  referenceProfileStore: AccountDraftStore;
  pendingCommands: PendingCommandStore;
  /**
   * G-133 (D-472): at launch, the import draft and result of any account other than the signed-in one are deleted
   * (`null`: nobody is signed in).
   */
  purgeImportRecordsExcept(keep: AccountId | null): Promise<Result<null, StorageUnavailable>>;
}

const unavailable: StorageUnavailable = { kind: 'storage_unavailable' };
const none = () => Promise.resolve(err(unavailable));

// The exported stores answer `storage_unavailable` until an implementation is registered; registering moves the
// implementation's methods onto these same objects, so every importer, early or late, reaches it (QG-15: the same
// typed error a device without storage gives).
export const draftStore: AccountDraftStore = { get: none, put: none, remove: none };
export const importDraftStore: AccountDraftStore = { get: none, put: none, remove: none };
export const importResultStore: AccountDraftStore = { get: none, put: none, remove: none };
export const layoutStore: AccountDraftStore = { get: none, put: none, remove: none };
export const settingsStore: AccountDraftStore = { get: none, put: none, remove: none };
export const referenceProfileStore: AccountDraftStore = { get: none, put: none, remove: none };
export const pendingCommands: PendingCommandStore = { put: none, remove: none, list: none };

let purge: DeviceStore['purgeImportRecordsExcept'] = none;

/** G-133 (D-472): see `DeviceStore.purgeImportRecordsExcept`; `storage_unavailable` until an implementation is registered. */
export function purgeImportRecordsExcept(keep: AccountId | null): Promise<Result<null, StorageUnavailable>> {
  return purge(keep);
}

/** Registers the client's implementation; a later call replaces the earlier one (tests, a new client). */
export function registerDeviceStore(implementation: DeviceStore): void {
  Object.assign(draftStore, implementation.draftStore);
  Object.assign(importDraftStore, implementation.importDraftStore);
  Object.assign(importResultStore, implementation.importResultStore);
  Object.assign(layoutStore, implementation.layoutStore);
  Object.assign(settingsStore, implementation.settingsStore);
  Object.assign(referenceProfileStore, implementation.referenceProfileStore);
  Object.assign(pendingCommands, implementation.pendingCommands);
  purge = implementation.purgeImportRecordsExcept;
}
