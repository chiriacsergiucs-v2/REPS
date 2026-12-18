// CMP-200 ImportWizard store (SM-5): the one in-memory state of the import wizard, shared by the web and the native app
// (Task 742). The import routes are separate screens, so the state lives here while any of them is mounted and is dropped
// once none is (navigation.md §6). The file never leaves the device before "Importă"; the editing state is also kept as
// the account's same-device draft (G-075, D-453) by each client's draft keeper. No React here: a client binds it with
// `subscribeWizard` and `wizardState` (useSyncExternalStore) in its own hook file.
import type { AccountId } from '@reps/shared/ids';
import { onImportSessionCleared } from './import-session.ts';
import { initialWizard, wizardFromDraft, type ImportDraft, type WizardState } from '../model/index.ts';

let state: WizardState = initialWizard(null);
// Sign-out drops the editing state (`clearImportSession`); registered when this module loads, which is when a state
// exists to drop.
onImportSessionCleared(() => resetWizard());
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function updateWizard(change: Partial<WizardState> | ((s: WizardState) => Partial<WizardState>)): void {
  state = { ...state, ...(typeof change === 'function' ? change(state) : change) };
  emit();
}

/** SM-5 Cancelled (and the end of the wizard's life): every choice is dropped. */
export function resetWizard(accountId: AccountId | null = null): void {
  state = initialWizard(accountId);
  emit();
}

export const wizardState = (): WizardState => state;

/** For `useSyncExternalStore`: the listener is called after every change. */
export function subscribeWizard(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Resume (G-075): the stored draft becomes the wizard state again. */
export function restoreWizard(draft: ImportDraft): void {
  state = wizardFromDraft(draft);
  emit();
}

/** Another account's state is never shown: when the wizard holds a different account's state it is reset to this one's. */
export function adoptAccount(accountId: AccountId): void {
  if (state.accountId !== accountId) resetWizard(accountId);
}

let mounted = 0;

/**
 * An import screen mounted: the returned function (its unmount) drops the state once no import screen is mounted any
 * more. The next screen mounts in the same update, so the drop is deferred one tick.
 */
export function mountWizard(): () => void {
  mounted += 1;
  return () => {
    mounted -= 1;
    setTimeout(() => {
      if (mounted === 0) resetWizard();
    }, 0);
  };
}
