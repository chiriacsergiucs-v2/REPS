// The "draft not saved" notice of the import wizard: the keeper (draft.tsx) sets the retry, every step draws it.
import { t } from '@reps/i18n';
import { useSyncExternalStore } from 'react';
import { RetryBlock } from '../RetryBlock.tsx';

// The keeper is mounted by step 1, but a draft fails to save while a later step is in front: every step reads this.
let retrySave: (() => void) | null = null;
const listeners = new Set<() => void>();
export const setRetrySave = (next: (() => void) | null) => {
  retrySave = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** "The draft was not saved" with a retry; drawn by every wizard page. */
export function DraftFailedNotice() {
  const retry = useSyncExternalStore(subscribe, () => retrySave);
  return retry ? <RetryBlock text={t('import.draftFailed')} onRetry={retry} /> : null;
}
