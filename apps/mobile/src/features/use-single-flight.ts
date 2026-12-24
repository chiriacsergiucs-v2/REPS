// One write at a time: a second tap while the first is in flight does nothing (it would send the same save again, under a
// new operation id). `busy` disables the button; the ref also stops two taps of one frame.
import { useCallback, useRef, useState } from 'react';

export function useSingleFlight(): [boolean, (run: () => Promise<unknown>) => void] {
  const [busy, setBusy] = useState(false);
  const flying = useRef(false);
  const start = useCallback((run: () => Promise<unknown>) => {
    if (flying.current) return;
    flying.current = true;
    setBusy(true);
    void run().finally(() => {
      flying.current = false;
      setBusy(false);
    });
  }, []);
  return [busy, start];
}
