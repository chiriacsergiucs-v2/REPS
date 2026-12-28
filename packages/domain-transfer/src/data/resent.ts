// What the launch resend does with the imports it got answered (G-075, D-427), once for the web and the Expo app: an
// accepted import is done with its same-device draft, and its result is held for SCR-054 and kept on the device until
// seen (G-133). A refused one keeps any draft, and the refusal is held and kept the same way (P1-40). Any other refused
// save is kept by the resend itself (`refused-saves.ts` in @reps/backend). Each app keeps its own resend call and sign-out
// guard.
import type { AccountId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { parseSentImport, type ImportSummary } from '../model/index.ts';
import { keepRefusedImport, keepSentImport } from './import-session.ts';
import type { TransferData } from './index.ts';

export function keepResentImports(
  data: Pick<TransferData, 'discardImportDraft' | 'saveSentImport'>,
  accountId: AccountId,
  answers: ReadonlyArray<{ name: string; result: Result<unknown, unknown> }>,
): void {
  for (const answer of answers) {
    if (answer.name !== 'transfer_import_batch') continue;
    if (!answer.result.ok) {
      const error = answer.result.error as { kind?: string };
      const refused = error.kind === 'consent_required' ? 'consent' : 'rejected';
      keepRefusedImport(accountId, refused);
      void data.saveSentImport({ accountId, refused });
      continue;
    }
    void data.discardImportDraft(accountId);
    const summary = answer.result.value as ImportSummary;
    keepSentImport(accountId, summary);
    // Only a whole summary is stored, so no record is kept that cannot be read back.
    const sent = parseSentImport({ accountId, summary });
    if (sent) void data.saveSentImport(sent);
  }
}
