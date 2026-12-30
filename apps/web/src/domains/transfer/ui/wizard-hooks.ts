// CMP-200 ImportWizard React bindings (Task 742): the state, its rules and its store are @reps/domain-transfer's; only
// the two hooks that bind the store to React live here. The routes `/cont/import/*` are separate screens, so the state is dropped once
// none is mounted.
import { useEffect, useSyncExternalStore } from 'react';
import type { TransferContext } from './shared.tsx';
import {
  adoptAccount,
  initialWizard,
  mountWizard,
  refusedImportFor,
  refusedImportHeld,
  sentImportFor,
  sentImportHeld,
  subscribeSentImport,
  subscribeWizard,
  wizardState,
  type WizardState,
} from '@reps/domain-transfer';
import type { AccountId } from '@reps/shared/ids';
import type { ImportSummary } from '@reps/domain-transfer';

/** The held result of a resent import for this account, or null. */
export function useSentImport(accountId: AccountId): ImportSummary | null {
  useSyncExternalStore(subscribeSentImport, sentImportHeld);
  return sentImportFor(accountId);
}

/** Why an import resent at launch was refused, or null. */
export function useRefusedImport(accountId: AccountId) {
  useSyncExternalStore(subscribeSentImport, refusedImportHeld);
  return refusedImportFor(accountId);
}

/** The wizard state of the signed-in account; another account's state is never shown (it is reset first). */
export function useWizard(accountId: AccountId): WizardState {
  useEffect(() => {
    adoptAccount(accountId);
  }, [accountId]);
  useEffect(() => mountWizard(), []);
  const snapshot = useSyncExternalStore(subscribeWizard, wizardState);
  return snapshot.accountId === accountId ? snapshot : initialWizard(accountId);
}

/** An import sent and not answered keeps its rows: an earlier step leads back to the preview, where it is retried. */
export function useHeldImport(ctx: TransferContext, state: WizardState): void {
  const held = state.phase !== 'editing';
  useEffect(() => {
    if (held) ctx.nav.go(ctx.nav.preview, { replace: true });
  }, [held, ctx.nav]);
}
