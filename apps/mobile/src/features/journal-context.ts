// What every food and strength screen reads from the device (ADR-032, Task 708): the signed-in account, the connection
// state, the device's time zone and clock. The journal date is the device's local calendar date (D-306, BR-045); it is
// read again on focus and on the return from the background, so a phone left open past midnight does not
// keep yesterday.
import { civilDateAt, deviceZone, type CivilDate, type IanaZone, type Instant } from '@reps/shared/time';
import type { AccountId } from '@reps/shared/ids';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useOnline } from '../platform/network.ts';
import { useSession } from '../session/session.tsx';
import { useForeground } from './use-foreground.ts';

export type JournalContext = {
  accountId: AccountId | null;
  online: boolean;
  zone: IanaZone;
  now: () => Instant;
  today: CivilDate;
};

export const nowInstant = (): Instant => new Date().toISOString() as Instant;

/** The device's IANA zone; UTC (logged by code) when the runtime does not name a valid one. */
export { deviceZone };

const todayNow = (): CivilDate => civilDateAt(nowInstant(), deviceZone());

export function useJournalContext(): JournalContext {
  const accountId = useSession().account?.id ?? null;
  const online = useOnline();
  const zone = deviceZone();
  // Held only to render again on a new day; the same day changes nothing.
  const [, setDay] = useState(todayNow);
  const readDay = useCallback(() => setDay(todayNow()), []);
  useFocusEffect(readDay);
  useForeground(readDay);
  return { accountId, online, zone, now: nowInstant, today: civilDateAt(nowInstant(), zone) };
}
