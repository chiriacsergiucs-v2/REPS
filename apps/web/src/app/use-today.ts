import { useEffect, useState } from 'react';
import { civilDateAt, deviceZone, type CivilDate } from '@reps/shared/time';

/** Today's date, read again when the app comes back to the front, so a screen left open past midnight moves on. */
export function useToday(now: () => Parameters<typeof civilDateAt>[0], zone?: Parameters<typeof civilDateAt>[1]) {
  const read = (): CivilDate => civilDateAt(now(), zone ?? deviceZone());
  const [today, setToday] = useState(read);
  useEffect(() => {
    const check = () => setToday(read());
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
    // `read` is new on each render; what it reads from is listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, zone]);
  return today;
}
