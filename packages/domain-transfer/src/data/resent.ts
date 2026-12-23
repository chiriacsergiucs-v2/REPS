// What the launch resend does with the imports it got answered (G-075, D-427), once for the web and the Expo app: the
// same-device draft is done with, and an accepted import's result is held for SCR-054 and kept on the device until seen
// (G-133). Each app keeps its own resend call and sign-out guard.
import type { AccountId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { parseSentImport, type ImportSummary } from '../model/index.ts';
import { keepSentImport } from './import-session.ts';
import type { TransferData } from './index.ts';

export function keepResentImports(
  data: Pick<TransferData, 'discardImportDraft' | 'saveSentImport'>,
  accountId: AccountId,
  answers: ReadonlyArray<{ name: string; result: Result<unknown, unknown> }>,
): void {
  for (const answer of answers) {
    if (answer.name !== 'transfer_import_batch') continue;
    void data.discardImportDraft(accountId);
    if (!answer.result.ok) continue;
    const summary = answer.result.value as ImportSummary;
    keepSentImport(accountId, summary);
    // Only a whole summary is stored, so no record is kept that cannot be read back.
    const sent = parseSentImport({ accountId, summary });
    if (sent) void data.saveSentImport(sent);
  }
}
