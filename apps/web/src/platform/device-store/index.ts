// Device store (C-PL-03, C-PL-04; ADR-010, D-419, D-427, D-429, D-453, D-472): IndexedDB database `reps`, version 6, with
// the account-keyed stores `workoutDrafts`, `pendingCommands`, `importDrafts` (the import wizard's same-device draft,
// G-075), `importResults` (the answered result of an import resent at launch, kept until seen, G-133), `dashboardLayouts`
// (the last known home layouts, F-098) `settings` (device-only settings: the accent, Task 229) and `referenceProfiles` (age and sex for the EFSA
// values, Task 933). A write resolves only
// after its transaction has completed with strict durability, so "Salvat pe acest dispozitiv" is shown only for a record that is on the device
// (T-082). A record that cannot be read is returned as `unreadable` with its raw value and never deleted (ADR-010,
// FB ADR-012 "never delete rows the app cannot read"). Persistent storage is requested on the first write (D-429).
//
// This is the web adapter of the `@reps/device` port (ADR-032, Task 704): the IndexedDB implementation, registered
// through `registerWebDeviceStore` (called by apps/web/src/platform/setup.ts and once more when this module loads).
import {
  registerDeviceStore,
  type AccountDraftStore,
  type DeviceStore,
  type DraftStoreError,
  type PendingCommand,
  type PendingCommandStore,
  type StorageUnavailable,
  type StoredDraft,
} from '@reps/device';
import { err, ok, type Result } from '@reps/shared/result';
import type { AccountId, OperationId } from '@reps/shared/ids';

export const DB_NAME = 'reps';
/**
 * Version 2 (G-075, D-453) adds `importDrafts`; version 3 (G-133, D-472) adds `importResults`; version 4 (F-098, Task
 * 758) adds `dashboardLayouts`; version 5 (F-124, Task 229) adds `settings`; version 6 (Task 933) adds `referenceProfiles`. A new version adds an
 * upgrade step and the T-202 test (D-715).
 */
export const DB_VERSION = 6;
export const STORES = {
  drafts: 'workoutDrafts',
  pending: 'pendingCommands',
  importDrafts: 'importDrafts',
  importResults: 'importResults',
  layouts: 'dashboardLayouts',
  settings: 'settings',
  referenceProfiles: 'referenceProfiles',
} as const;

const unavailable: StorageUnavailable = { kind: 'storage_unavailable' };
let connection: Promise<IDBDatabase | null> | null = null;
let persistRequested = false;

/**
 * The upgrade steps, one per version; 1 creates the draft and pending stores, 2 the import drafts, 3 the import results,
 * 4 the dashboard layouts, 5 the device settings, 6 the reference profiles.
 */
function upgrade(db: IDBDatabase, oldVersion: number): void {
  if (oldVersion < 1) {
    db.createObjectStore(STORES.drafts, { keyPath: 'accountId' });
    const pending = db.createObjectStore(STORES.pending, { keyPath: 'operationId' });
    pending.createIndex('accountId', 'accountId', { unique: false });
  }
  if (oldVersion < 2) db.createObjectStore(STORES.importDrafts, { keyPath: 'accountId' });
  if (oldVersion < 3) db.createObjectStore(STORES.importResults, { keyPath: 'accountId' });
  if (oldVersion < 4) db.createObjectStore(STORES.layouts, { keyPath: 'accountId' });
  if (oldVersion < 5) db.createObjectStore(STORES.settings, { keyPath: 'accountId' });
  if (oldVersion < 6) db.createObjectStore(STORES.referenceProfiles, { keyPath: 'accountId' });
}

function open(): Promise<IDBDatabase | null> {
  if (connection) return connection;
  const opening = new Promise<IDBDatabase | null>((resolve) => {
    const factory = globalThis.indexedDB;
    if (!factory) {
      resolve(null);
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(DB_NAME, DB_VERSION);
    } catch {
      resolve(null);
      return;
    }
    request.onupgradeneeded = (event) => upgrade(request.result, event.oldVersion);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        connection = null;
      };
      // Closed by the browser (storage cleared, an engine fault): the next call opens a new one.
      db.onclose = () => {
        connection = null;
      };
      resolve(db);
    };
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  }).then((db) => {
    if (!db) connection = null;
    return db;
  });
  connection = opening;
  return opening;
}

/** Closes the connection; the next call opens a new one (a relaunch in tests, a version change in production). */
export async function closeDeviceStore(): Promise<void> {
  const db = await connection;
  db?.close();
  connection = null;
}

function requestPersistence(): void {
  if (persistRequested) return;
  persistRequested = true;
  // D-429: the request costs nothing; whether a browser honours it is not verified (TH-021).
  void globalThis.navigator?.storage?.persist?.().catch(() => false);
}

/** Runs one read-write transaction and resolves after it completed with strict durability. */
async function write(store: string, change: (s: IDBObjectStore) => void): Promise<Result<void, StorageUnavailable>> {
  const db = await open();
  if (!db) return err(unavailable);
  requestPersistence();
  return new Promise((resolve) => {
    let tx: IDBTransaction;
    try {
      tx = db.transaction(store, 'readwrite', { durability: 'strict' });
      change(tx.objectStore(store));
    } catch {
      resolve(err(unavailable));
      return;
    }
    tx.oncomplete = () => resolve(ok(undefined));
    tx.onerror = () => resolve(err(unavailable));
    tx.onabort = () => resolve(err(unavailable));
  });
}

async function read<T>(store: string, get: (s: IDBObjectStore) => IDBRequest): Promise<Result<T, StorageUnavailable>> {
  const db = await open();
  if (!db) return err(unavailable);
  return new Promise((resolve) => {
    try {
      const request = get(db.transaction(store, 'readonly').objectStore(store));
      request.onsuccess = () => resolve(ok(request.result as T));
      request.onerror = () => resolve(err(unavailable));
    } catch {
      resolve(err(unavailable));
    }
  });
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** One record per account in one store: the reader and owner pattern of C-PL-03, shared by every same-device draft. */
function accountDraftStore(store: string): AccountDraftStore {
  return {
    /**
     * The account's draft, `null` when there is none. `parse` is the owner's reader; a record it cannot read comes
     * back as `unreadable` with the raw value, and stays on the device.
     */
    async get<D extends StoredDraft>(
      accountId: AccountId,
      parse: (raw: Record<string, unknown>) => D | null = (raw) => raw as D,
    ): Promise<Result<D | null, DraftStoreError>> {
      const found = await read<unknown>(store, (s) => s.get(accountId));
      if (!found.ok) return found;
      const raw = found.value;
      if (raw === undefined) return ok(null);
      if (!isRecord(raw) || raw.accountId !== accountId) return err({ kind: 'unreadable', raw });
      const draft = parse(raw);
      return draft ? ok(draft) : err({ kind: 'unreadable', raw });
    },
    /** Resolves after the record is durably on the device (T-082); a full replace of the account's record. */
    async put<D extends StoredDraft>(draft: D): Promise<Result<D, StorageUnavailable>> {
      const written = await write(store, (s) => s.put(draft));
      return written.ok ? ok(draft) : written;
    },
    async remove(accountId: AccountId): Promise<Result<null, StorageUnavailable>> {
      const written = await write(store, (s) => s.delete(accountId));
      return written.ok ? ok(null) : written;
    },
  };
}

/** C-PL-03: one workout draft per account; explicit discard or a server-confirmed finish only (ADR-010). */
const draftStore = accountDraftStore(STORES.drafts);

/** C-PL-03 for the import wizard's draft (G-075, D-453): removed when the import is sent and at sign-out. */
const importDraftStore = accountDraftStore(STORES.importDrafts);

/** C-PL-03 for the answered result of an import resent at launch (G-133, D-472): kept until the owner has seen it. */
const importResultStore = accountDraftStore(STORES.importResults);

/** C-PL-03 for the last known dashboard layouts (F-098, Task 758): a cache; the server copy wins. */
const layoutStore = accountDraftStore(STORES.layouts);

/** C-PL-03 for the device-only settings of an account (F-124, Task 229); kept at sign-out. */
const settingsStore = accountDraftStore(STORES.settings);

/** C-FO-106 (Task 933): age and sex for the EFSA values; removed at sign-out. */
const referenceProfileStore = accountDraftStore(STORES.referenceProfiles);

/**
 * G-133 (D-472): at launch, the import draft and result of any account other than the signed-in one are deleted (`null`:
 * nobody is signed in), with its age and sex (C-FO-106). They hold personal data and are not kept for an account whose session is gone. A record is
 * removed by its key, so another account's record is never read or parsed.
 */
async function purgeImportRecordsExcept(keep: AccountId | null): Promise<Result<null, StorageUnavailable>> {
  for (const store of [STORES.importDrafts, STORES.importResults, STORES.referenceProfiles]) {
    const keys = await read<IDBValidKey[]>(store, (s) => s.getAllKeys());
    if (!keys.ok) return keys;
    for (const key of keys.value) {
      if (keep !== null && key === (keep as IDBValidKey)) continue;
      const removed = await write(store, (s) => s.delete(key));
      if (!removed.ok) return removed;
    }
  }
  return ok(null);
}

const isPending = (value: unknown): value is PendingCommand =>
  isRecord(value) &&
  typeof value.accountId === 'string' &&
  typeof value.operationId === 'string' &&
  typeof value.name === 'string' &&
  typeof value.createdAt === 'string';

/** C-PL-04: commands waiting for a definitive answer, keyed by operation id, listed per account. */
const pendingCommands: PendingCommandStore = {
  async put(command: PendingCommand): Promise<Result<PendingCommand, StorageUnavailable>> {
    const written = await write(STORES.pending, (s) => s.put(command));
    return written.ok ? ok(command) : written;
  },
  async remove(operationId: OperationId): Promise<Result<null, StorageUnavailable>> {
    const written = await write(STORES.pending, (s) => s.delete(operationId));
    return written.ok ? ok(null) : written;
  },
  /** Oldest first; a record that cannot be read is skipped here and kept on the device. */
  async list(accountId: AccountId): Promise<Result<PendingCommand[], StorageUnavailable>> {
    const found = await read<unknown[]>(STORES.pending, (s) => s.index('accountId').getAll(accountId));
    if (!found.ok) return found;
    return ok(found.value.filter(isPending).sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
  },
};

/** The IndexedDB implementation of the device-store port. */
export const webDeviceStore: DeviceStore = {
  draftStore,
  importDraftStore,
  importResultStore,
  layoutStore,
  settingsStore,
  referenceProfileStore,
  pendingCommands,
  purgeImportRecordsExcept,
};

/** Registers the IndexedDB store with `@reps/device`; safe to call more than once. */
export function registerWebDeviceStore(): void {
  registerDeviceStore(webDeviceStore);
}
registerWebDeviceStore();
