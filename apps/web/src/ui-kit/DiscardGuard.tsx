// The leave guard of a form that only has typed input to lose (G-051): in-app navigation asks "Renunți la modificări?"
// and a reload or a closed tab is asked about by the browser, only while the form is dirty. Render the returned element.
import { useState, type ReactElement } from 'react';
import { afterDialogClosed, DiscardConfirm } from './Dialog.tsx';
import { useLeaveGuard } from './LeaveGuard.tsx';

export function useDiscardGuard(dirty: boolean): ReactElement {
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const release = useLeaveGuard(dirty, (proceed) => setLeaving(() => proceed), true);
  return (
    <DiscardConfirm
      open={leaving !== null}
      onKeep={() => setLeaving(null)}
      onDiscard={() => {
        const proceed = leaving;
        setLeaving(null);
        if (!proceed) return;
        // The dialog takes its history entry back first, so the navigation is not undone by that step.
        afterDialogClosed(() => {
          release();
          proceed();
        });
      }}
    />
  );
}
