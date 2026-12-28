// Device store, native adapter of the `@reps/device` port (C-PL-03, C-PL-04; ADR-010, ADR-032, Task 705). The same
// semantics as the IndexedDB adapter in apps/web/src/platform/device-store/index.ts, over AsyncStorage:
//  - one JSON record per account in each draft store, one per operation id for pending commands, keys scoped by account id
//    (`reps:device:v1:<store>:<accountId>[:<operationId>]`; account and operation ids are UUIDs, no colon);
//  - a write resolves after AsyncStorage has stored the value; a storage failure is `storage_unavailable` (QG-15);
//  - a record that cannot be read (not JSON, not an object, another account's, or refused by the owner's `parse`) is
//    `unreadable` with its raw value, and stays on the device; a pending record that cannot be read is skipped by `list`
//    and kept; nothing is clamped or repaired.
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
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'reps:device:v1:';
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
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const prefixOf = (store: string): string => `${PREFIX}${store}:`;

async function readValue(key: string): Promise<Result<string | null, StorageUnavailable>> {
  try {
    return ok(await AsyncStorage.getItem(key));
  } catch {
    return err(unavailable);
  }
}

async function writeValue(key: string, value: string): Promise<Result<null, StorageUnavailable>> {
  try {
    await AsyncStorage.setItem(key, value);
    return ok(null);
  } catch {
    return err(unavailable);
  }
}

async function removeKeys(keys: readonly string[]): Promise<Result<null, StorageUnavailable>> {
  try {
    for (const key of keys) await AsyncStorage.removeItem(key);
    return ok(null);
  } catch {
    return err(unavailable);
  }
}

async function keysOf(store: string): Promise<Result<string[], StorageUnavailable>> {
  try {
    return ok((await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(prefixOf(store))));
  } catch {
    return err(unavailable);
  }
}

/** One record per account in one store: the reader and owner pattern of C-PL-03, shared by every same-device draft. */
function accountDraftStore(store: string): AccountDraftStore {
  const keyFor = (accountId: AccountId): string => `${prefixOf(store)}${accountId}`;
  return {
    async get<D extends StoredDraft>(
      accountId: AccountId,
      parse: (raw: Record<string, unknown>) => D | null = (raw) => raw as D,
    ): Promise<Result<D | null, DraftStoreError>> {
      const found = await readValue(keyFor(accountId));
      if (!found.ok) return found;
      if (found.value === null) return ok(null);
      let raw: unknown;
      try {
        raw = JSON.parse(found.value);
      } catch {
        return err({ kind: 'unreadable', raw: found.value });
      }
      if (!isRecord(raw) || raw.accountId !== accountId) return err({ kind: 'unreadable', raw });
      const draft = parse(raw);
      return draft ? ok(draft) : err({ kind: 'unreadable', raw });
    },
    async put<D extends StoredDraft>(draft: D): Promise<Result<D, StorageUnavailable>> {
      const written = await writeValue(keyFor(draft.accountId), JSON.stringify(draft));
      return written.ok ? ok(draft) : written;
    },
    remove: (accountId) => removeKeys([keyFor(accountId)]),
  };
}

const isPending = (value: unknown): value is PendingCommand =>
  isRecord(value) &&
  typeof value.accountId === 'string' &&
  typeof value.operationId === 'string' &&
  typeof value.name === 'string' &&
  typeof value.createdAt === 'string';

/** C-PL-04: commands waiting for a definitive answer, keyed by account and operation id, listed per account. */
const pendingCommands: PendingCommandStore = {
  async put(command: PendingCommand): Promise<Result<PendingCommand, StorageUnavailable>> {
    const written = await writeValue(
      `${prefixOf(STORES.pending)}${command.accountId}:${command.operationId}`,
      JSON.stringify(command),
    );
    return written.ok ? ok(command) : written;
  },
  async remove(operationId: OperationId): Promise<Result<null, StorageUnavailable>> {
    const keys = await keysOf(STORES.pending);
    if (!keys.ok) return keys;
    return removeKeys(keys.value.filter((key) => key.endsWith(`:${operationId}`)));
  },
  /** Oldest first; a record that cannot be read is skipped here and kept on the device. */
  async list(accountId: AccountId): Promise<Result<PendingCommand[], StorageUnavailable>> {
    const keys = await keysOf(STORES.pending);
    if (!keys.ok) return keys;
    const own = keys.value.filter((key) => key.startsWith(`${prefixOf(STORES.pending)}${accountId}:`));
    const found: PendingCommand[] = [];
    for (const key of own) {
      const value = await readValue(key);
      if (!value.ok) return value;
      if (value.value === null) continue;
      let record: unknown;
      try {
        record = JSON.parse(value.value);
      } catch {
        continue;
      }
      if (isPending(record) && record.accountId === accountId) found.push(record);
    }
    return ok(found.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
  },
};

/**
 * G-133 (D-472): at launch, the import draft and result of any account other than the signed-in one are deleted (`null`:
 * nobody is signed in). A record is removed by its key, so another account's record is never read or parsed.
 */
async function purgeImportRecordsExcept(keep: AccountId | null): Promise<Result<null, StorageUnavailable>> {
  for (const store of [STORES.importDrafts, STORES.importResults, STORES.referenceProfiles]) {
    const keys = await keysOf(store);
    if (!keys.ok) return keys;
    const doomed = keys.value.filter((key) => keep === null || key !== `${prefixOf(store)}${keep}`);
    const removed = await removeKeys(doomed);
    if (!removed.ok) return removed;
  }
  return ok(null);
}

/** The AsyncStorage implementation of the device-store port. */
export const nativeDeviceStore: DeviceStore = {
  draftStore: accountDraftStore(STORES.drafts),
  importDraftStore: accountDraftStore(STORES.importDrafts),
  importResultStore: accountDraftStore(STORES.importResults),
  layoutStore: accountDraftStore(STORES.layouts),
  settingsStore: accountDraftStore(STORES.settings),
  referenceProfileStore: accountDraftStore(STORES.referenceProfiles),
  pendingCommands,
  purgeImportRecordsExcept,
};

/** Registers the AsyncStorage store with `@reps/device`; safe to call more than once. */
export function registerNativeDeviceStore(): void {
  registerDeviceStore(nativeDeviceStore);
}
