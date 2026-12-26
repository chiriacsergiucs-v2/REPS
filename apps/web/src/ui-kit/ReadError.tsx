// The one state of a failed read (CMP-222 Banner, error tone): what happened, and "Încearcă din nou" when the read can be
// asked again. It is announced (role="alert"). Inside a dashboard widget the retry button also names the widget, so
// several of them stay apart (WCAG 2.4.6).
import { createContext, useContext, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Banner } from './Banner.tsx';

/** The title of the surrounding dashboard widget; null outside one. */
export const WidgetName = createContext<string | null>(null);

/** The accessible name of a retry button, only inside a widget: the visible label first, then the widget's title. */
export function useRetryName(label: string): string | undefined {
  const widget = useContext(WidgetName);
  return widget === null ? undefined : t('a11y.itemAction', { action: label, item: widget });
}

export function ReadError({
  text,
  onRetry,
  retryLabel = t('action.retry'),
}: {
  /** Already translated. */
  text: string;
  onRetry?: (() => void) | undefined;
  /** Where the way to ask again has its own words. */
  retryLabel?: string;
}): ReactElement {
  const accessibleName = useRetryName(retryLabel);
  return (
    <Banner
      tone="error"
      alert
      text={text}
      {...(onRetry
        ? { action: { label: retryLabel, onPress: onRetry, variant: 'secondary' as const, accessibleName } }
        : {})}
    />
  );
}
