// The steps of "Importă" on the preview (SCR-053; SM-5 rows 11, 20, 22; BR-019) over the wizard store, shared by the web
// and the native screens.
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { IanaZone } from '@reps/shared/time';
import { buildImportPayload, mappingOf, type PreviewRow, type RowFix } from '../model/index.ts';
import type { TransferData } from './index.ts';
import { importSessionGeneration, keepRefusedImport, keepSentImport } from './import-session.ts';
import { updateWizard, wizardState } from './wizard-store.ts';

export function fixImportRow(rowNumber: number, change: RowFix): void {
  updateWizard((s) => ({ fixes: { ...s.fixes, [rowNumber]: { ...s.fixes[rowNumber], ...change } } }));
}

/** Builds the payload and its operation id, kept for every retry; does nothing while a choice is missing. */
export function prepareImport(
  preview: PreviewRow[] | null,
  opts: { zone: IanaZone; newOperationId: () => OperationId; newId: () => Uuid },
): void {
  const state = wizardState();
  const mapping = mappingOf(state.mapping);
  const { delimiter, dateOrder, decimalMark } = state.format;
  if (!preview || !mapping || !state.file || !delimiter || !dateOrder || !decimalMark) return;
  updateWizard({
    pending: {
      operationId: opts.newOperationId(),
      payload: buildImportPayload({
        rows: preview,
        links: state.links,
        format: { delimiter, dateOrder, decimalMark },
        mapping,
        fileFingerprint: state.file.fingerprint,
        zone: opts.zone,
        newId: opts.newId,
      }),
    },
  });
}

/**
 * Sends the pending import, when there is one. `onSending` runs just before; `onStored` and `onRefused` run in the same
 * tick as the state change, so a screen leaves or shows the refusal before it renders again.
 */
export async function sendPendingImport(
  data: Pick<TransferData, 'importWorkouts'>,
  accountId: AccountId,
  on: { sending: () => void; stored: () => void; refused: (reason: 'rejected' | 'consent') => void },
): Promise<void> {
  const pending = wizardState().pending;
  if (!pending) return;
  updateWizard({ phase: 'sending' });
  on.sending();
  const generation = importSessionGeneration();
  const answer = await data.importWorkouts(pending.payload, { operationId: pending.operationId, accountId });
  // The wizard was left while the send was in flight: the answer is kept like a launch resend's (SCR-050 says it), and
  // the screen the person moved to stays. An unknown outcome is resent at the next launch from the device record.
  if (wizardState().pending?.operationId !== pending.operationId) {
    if (importSessionGeneration() !== generation) return; // signed out meanwhile
    if (answer.ok) keepSentImport(accountId, answer.value);
    else if (!['offline', 'unconfirmed', 'unauthenticated'].includes(answer.error.kind))
      keepRefusedImport(accountId, answer.error.kind === 'consent_required' ? 'consent' : 'rejected');
    return;
  }
  if (answer.ok) {
    updateWizard({ result: answer.value, phase: 'editing', pending: null });
    on.stored();
    return;
  }
  switch (answer.error.kind) {
    case 'offline':
    case 'unconfirmed':
    case 'unauthenticated':
      // SM-5 rows 11 and 22: the outcome is unknown; the same id and payload are kept for "Încearcă din nou".
      updateWizard({ phase: 'unconfirmed' });
      return;
    default:
      // SM-5 row 20 (or not recorded on the device, C-PL-04): nothing was stored; back to the preview.
      updateWizard({ phase: 'editing', pending: null });
      on.refused(answer.error.kind === 'consent_required' ? 'consent' : 'rejected');
  }
}
