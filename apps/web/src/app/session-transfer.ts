// What transfer does as the session changes (services.tsx `SessionHooks`), and the resend at launch.
import { resendPendingCommands, type Send } from '@reps/backend';
import {
  clearImportSession,
  importSessionGeneration,
  keepResentImports,
  restoreSentImport,
  transferData,
} from '@reps/domain-transfer';
import type { AccountId } from '@reps/shared/ids';
import type { SessionHooks } from './services.tsx';

/**
 * D-427 at launch: resends the account's pending commands. G-075: an import resent and answered shows its result on
 * SCR-054 (held in memory), and its same-device draft is done with.
 */
export async function resendAndKeep(accountId: AccountId, send?: Send): Promise<unknown> {
  const generation = importSessionGeneration();
  const report = await resendPendingCommands(accountId, send);
  // Signed out while the resend was in flight: the account that left keeps nothing in memory or on the device.
  if (report.ok && generation === importSessionGeneration())
    keepResentImports(transferData, accountId, report.value.answers);
  return report;
}

export const transferSession: SessionHooks = {
  // G-028: the last-loaded copies end with the session (sign-out, or a session that ended elsewhere).
  noAccount: () => clearImportSession(),
  // G-133 (D-472): import records of an account that is no longer signed in go; the signed-in account's kept result of a
  // resent import is shown again until it has been seen.
  restored: ({ accountId }, { transfer }, live) => {
    void transfer.purgeImportRecordsExcept(accountId);
    if (!accountId) return;
    void transfer.readSentImport(accountId).then((kept) => {
      if (live() && kept.ok && kept.value) restoreSentImport(kept.value);
    });
  },
  // G-133 (D-472): an account that expired earlier in this tab leaves no import records to the next one.
  signedIn: (accountId, { transfer }) => {
    void transfer.purgeImportRecordsExcept(accountId);
  },
  // Bump the import-session generation first: a resend still in flight must not keep its result after the discards.
  signingOut: () => clearImportSession(),
  // G-075: the import draft holds journal data and is removed at sign-out (unlike the workout draft, D-453).
  beforeSignOut: async (accountId, { transfer }) => {
    await transfer.discardImportDraft(accountId);
    await transfer.discardSentImport(accountId);
  },
};
