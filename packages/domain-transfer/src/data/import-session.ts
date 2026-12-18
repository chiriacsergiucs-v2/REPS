// The import session state that outlives the wizard screens (G-075, Task 748): the result of an import resent at launch
// and answered, and the sign-out generation. Split from `wizard-store.ts` so the app's start code (the launch resend and
// sign-out) does not load the wizard model and its CSV interpreter, which only the import screens need (start-bundle
// budget, D-481). No React here.
import type { AccountId } from '@reps/shared/ids';
import type { ImportSummary } from '../model/index.ts';

/**
 * The result of an import that was resent at launch and answered (G-075, C-PL-04 / D-427), shown on SCR-054. Held in
 * memory for this session only; it is dropped with the other import state at sign-out.
 */
export type SentImportHeld = { accountId: AccountId; summary: ImportSummary };
let sentResult: SentImportHeld | null = null;
const sentListeners = new Set<() => void>();
const emitSent = () => sentListeners.forEach((l) => l());

export function keepSentImport(accountId: AccountId, summary: ImportSummary): void {
  sentResult = { accountId, summary };
  emitSent();
}

/** The held result was shown; it is not kept after SCR-054 is left. */
export function dropSentImport(): void {
  sentResult = null;
  emitSent();
}

// Counts sign-outs: a resend that was in flight at sign-out must not keep its result for the account that left (Task 748).
let sessionGeneration = 0;

/** The current import-session generation; it changes at every sign-out (`clearImportSession`). */
export const importSessionGeneration = (): number => sessionGeneration;

const clearedListeners = new Set<() => void>();

/** The wizard store registers its reset here, so this module does not import the wizard model. */
export function onImportSessionCleared(listener: () => void): void {
  clearedListeners.add(listener);
}

/** Sign-out: the wizard state and the held result of a resent import are dropped. */
export function clearImportSession(): void {
  sessionGeneration += 1;
  sentResult = null;
  emitSent();
  clearedListeners.forEach((l) => l());
}

export function subscribeSentImport(listener: () => void): () => void {
  sentListeners.add(listener);
  return () => sentListeners.delete(listener);
}

export const sentImportHeld = (): SentImportHeld | null => sentResult;

/** The held result of a resent import for this account, or null. */
export const sentImportFor = (accountId: AccountId): ImportSummary | null =>
  sentResult?.accountId === accountId ? sentResult.summary : null;
