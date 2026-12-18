// D-427 at launch: resends the account's pending commands with their stored ids. G-075: an import resent and answered
// shows its result on step 5 (held in memory), and its same-device draft is done with; G-133: the result is also kept on
// the device until seen. The session provider (Task 707) calls this once after the session is restored or the sign-in completes, and
// `clearImportSession` at sign-out. Native counterpart of the web's `resendAndKeep`.
import { parseSentImport, transferData, type ImportSummary } from '@reps/domain-transfer';
import type { AccountId } from '@reps/shared/ids';
import { resendPendingCommands } from '../../platform/features.ts';
import { importSessionGeneration, keepSentImport } from '@reps/domain-transfer';

export async function resendAndKeep(accountId: AccountId): Promise<unknown> {
  const generation = importSessionGeneration();
  const report = await resendPendingCommands(accountId);
  // Signed out while the resend was in flight: the account that left keeps nothing in memory or on the device.
  if (report.ok && generation === importSessionGeneration()) {
    for (const answer of report.value.answers) {
      if (answer.name !== 'transfer_import_batch') continue;
      void transferData.discardImportDraft(accountId);
      if (answer.result.ok) {
        const summary = answer.result.value as ImportSummary;
        keepSentImport(accountId, summary);
        const sent = parseSentImport({ accountId, summary });
        if (sent) void transferData.saveSentImport(sent);
      }
    }
  }
  return report;
}
