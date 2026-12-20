// The text of a failed read's Error state (Task 783; the native counterpart of the web kit's readFailureText): a read
// cut at the server's row limit says the list is too long instead of the generic error, so a partial list is never
// shown as the whole one (QG-15).
import { t } from '@reps/i18n';

/**
 * `error` is the failed read's error as the screen holds it (required, so a screen cannot forget to pass it; `undefined`
 * only where the read has no error value); anything but a `truncated` kind shows `otherwise`, the
 * screen's own failure text, or the generic error.
 */
export function readFailureText(error: { readonly kind: string } | undefined, otherwise?: string): string {
  return error?.kind === 'truncated' ? t('state.truncated') : (otherwise ?? t('error.generic'));
}
