// The screen's one h1 (the Ritm design-system artifact). It takes focus after a route change (§11) and names the
// document.
import { useEffect, type ReactElement } from 'react';
import { t } from '../platform/i18n/index.ts';

export function ScreenTitle({ children }: { children: string }): ReactElement {
  useEffect(() => {
    document.title = `${children} · ${t('shell.wordmark')}`;
  }, [children]);
  return (
    <h1 tabIndex={-1} className="screen__title">
      {children}
    </h1>
  );
}
