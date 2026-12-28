// The saves the server refused when they were resent at launch (D-427). No screen waits for that answer, so the refusal
// is kept until the person has closed the app's notice: the pending record stays on the device as a refused one,
// without its input (QG-05), and is never sent again. A refused import has its own notice (P1-40) and is not kept here.
import { pendingCommands, type PendingCommand } from '@reps/device';
import type { AccountId } from '@reps/shared/ids';

/** The commands whose refusal another part of the app keeps and shows (`keepResentImports` in transfer). */
const SHOWN_ELSEWHERE: ReadonlySet<string> = new Set(['transfer_import_batch']);

/** The accounts with a refusal the person has not closed yet; read again from the device at every launch resend. */
const held = new Set<AccountId>();
const listeners = new Set<() => void>();

function hold(accountId: AccountId, present: boolean): void {
  if (held.has(accountId) === present) return;
  if (present) held.add(accountId);
  else held.delete(accountId);
  for (const listener of listeners) listener();
}

/** Parts the account's records into those still to send, answering them, and those refused earlier, which are held. */
export function withoutRefused(accountId: AccountId, listed: PendingCommand[]): PendingCommand[] {
  const waiting = listed.filter((command) => command.refused === undefined);
  if (waiting.length < listed.length) hold(accountId, true);
  return waiting;
}

/** Keeps a definitive refusal of a resent command: its name and the error kind only, never the input. */
export async function keepRefusedSave(command: PendingCommand, kind: string): Promise<void> {
  if (SHOWN_ELSEWHERE.has(command.name)) return;
  const { accountId, operationId, name, createdAt } = command;
  // Without storage the notice still shows in this session.
  await pendingCommands.put({ accountId, operationId, name, createdAt, input: null, refused: kind });
  hold(accountId, true);
}

/** True while the account has a refused save the person has not closed. */
export const hasRefusedSaves = (accountId: AccountId | null): boolean => accountId !== null && held.has(accountId);

export function subscribeRefusedSaves(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The person closed the notice: the account's refused records leave the device. */
export async function dismissRefusedSaves(accountId: AccountId): Promise<void> {
  hold(accountId, false);
  const listed = await pendingCommands.list(accountId);
  if (!listed.ok) return; // the records stay and the notice shows again at the next launch
  for (const command of listed.value) {
    if (command.refused !== undefined) await pendingCommands.remove(command.operationId);
  }
}
