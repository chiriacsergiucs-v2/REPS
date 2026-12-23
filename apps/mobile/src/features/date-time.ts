// An instant as the screens of coaching and consent show it (ADR-014), in the device's zone.
import { LOCALE } from '@reps/i18n';

/** "8 dec., 19:02". */
export function formatDateTime(instant: string): string {
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(
    new Date(instant),
  );
}
