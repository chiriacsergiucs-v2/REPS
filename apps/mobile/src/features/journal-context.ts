// What every food and strength screen reads from the device (ADR-032, Task 708): the signed-in account, the connection
// state, the device's time zone and clock. The journal date is the device's local calendar date (D-306, BR-045).
import { logUnexpected } from '@reps/shared/logger';
import { civilDateAt, isIanaZone, type CivilDate, type IanaZone, type Instant } from '@reps/shared/time';
import type { AccountId } from '@reps/shared/ids';
import { useOnline } from '../platform/network.ts';
import { useSession } from '../session/session.tsx';

export type JournalContext = {
  accountId: AccountId | null;
  online: boolean;
  zone: IanaZone;
  now: () => Instant;
  today: CivilDate;
};

export const nowInstant = (): Instant => new Date().toISOString() as Instant;

let zoneCache: IanaZone | null = null;
/** The device's IANA zone; UTC (logged by code) when the runtime does not name a valid one. */
export function deviceZone(): IanaZone {
  if (zoneCache) return zoneCache;
  const name = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (typeof name === 'string' && isIanaZone(name)) zoneCache = name;
  else {
    logUnexpected({ source: 'features.journal', code: 'device_zone_unavailable' });
    zoneCache = 'UTC' as IanaZone;
  }
  return zoneCache;
}

export function useJournalContext(): JournalContext {
  const accountId = useSession().account?.id ?? null;
  const online = useOnline();
  const zone = deviceZone();
  return { accountId, online, zone, now: nowInstant, today: civilDateAt(nowInstant(), zone) };
}
