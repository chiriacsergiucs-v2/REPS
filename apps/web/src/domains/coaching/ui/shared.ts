// What the coaching panels share: a server read held in the panel's own state (ADR-011: no global store, refetched on
// focus), the ro-RO time text and the message of a command error. Every visible string goes through t() (QG-07).
import { useCallback, useEffect, useState } from 'react';
import { LOCALE, t } from '@reps/i18n';
import type { CommandError } from '@reps/backend';
import type { Result } from '@reps/shared/result';
import { checkText, TEXT_MAX_LENGTH, type CoachingError } from '@reps/domain-coaching/model';

export type Load<T> =
  { status: 'loading' } | { status: 'ready'; value: T } | { status: 'error'; error: { readonly kind: string } };

/** `read` must be stable (useCallback in the caller): a new function is a new read. */
export function useLoad<T, E extends { readonly kind: string }>(
  read: () => Promise<Result<T, E>>,
): [Load<T>, () => void] {
  const [state, setState] = useState<Load<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void read().then((result) => {
      if (!live) return;
      // A refetch that fails after a read succeeded (offline focus refetch) keeps the panel it already shows.
      setState((prev) =>
        result.ok
          ? { status: 'ready', value: result.value }
          : prev.status === 'ready'
            ? prev
            : { status: 'error', error: result.error },
      );
    });
    return () => {
      live = false;
    };
  }, [read, attempt]);
  useEffect(() => {
    const onFocus = () => setAttempt((n) => n + 1);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return [state, reload];
}

/** "8 dec., 19:02" in the device's zone. */
export function formatDateTime(instant: string): string {
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(
    new Date(instant),
  );
}

/** The message of a command error with no field of its own; `denied` is handled by the caller. */
export function commandText(error: CommandError<CoachingError>): string {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unauthenticated') return t('auth.expired');
  if (error.kind === 'invalid' && error.field === 'body' && error.code === 'too_long') return tooLongText();
  if (error.kind === 'invalid') return t('coach.textRequired');
  return t('error.generic');
}

/** "Textul poate avea cel mult 2.000 de caractere." (OPEN-401, Tasks 124 and 126). */
function tooLongText(max: number = TEXT_MAX_LENGTH): string {
  return t('coach.textTooLong', { max: new Intl.NumberFormat(LOCALE).format(max) });
}

/**
 * Why the save action of a bounded text stays aria-disabled, or undefined when it can be sent (T-107): empty after
 * trimming, or over `max` code points (OPEN-401). Without `max` only the empty rule applies.
 */
export function blockedTextReason(raw: string, max?: number): string | undefined {
  const check = checkText(raw, max);
  if (check.kind === 'empty') return t('coach.textRequired');
  if (check.kind === 'too_long') return tooLongText(check.max);
  return undefined;
}
