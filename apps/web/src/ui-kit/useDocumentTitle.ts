// Names the document after the screen, as app/ScreenTitle.tsx does, for the domain screens that draw their own h1
// (domains may not import src/app). `null` leaves the title as it is, e.g. while the screen's name is still unknown.
import { useEffect } from 'react';
import { t } from '@reps/i18n';

export function useDocumentTitle(title: string | null): void {
  useEffect(() => {
    if (title !== null) document.title = `${title} · ${t('shell.wordmark')}`;
  }, [title]);
}
