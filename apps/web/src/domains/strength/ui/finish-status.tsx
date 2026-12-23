// Task 247 (PF-125): the confirmation state of a finish on SCR-020 and SCR-021. "Not yet confirmed" until the server
// acknowledges, then "confirmed". Display only: a finish with no connection is still refused and nothing is queued
// (D-317, ADR-010, Question 13). Passed to the screens only by a build that enables F-059 (T-201).
import type { ReactElement } from 'react';
import { tFinishStatus } from '@reps/i18n/w2strength';

export type FinishStatus = 'pending' | 'confirmed' | null;

export type FinishStatusParts = {
  /** The live region; it stays mounted while empty so a change is announced (T-191). */
  Status: (props: { state: FinishStatus }) => ReactElement;
  /** The text of the toast that carries the confirmation to the next screen. */
  confirmedText: () => string;
};

function Status({ state }: { state: FinishStatus }): ReactElement {
  return (
    <p role="status">
      {state === 'pending' ? tFinishStatus('strength.finish.pending.waiting') : null}
      {state === 'confirmed' ? tFinishStatus('strength.finish.pending.confirmed') : null}
    </p>
  );
}

export const finishStatusParts: FinishStatusParts = {
  Status,
  confirmedText: () => tFinishStatus('strength.finish.pending.confirmed'),
};
