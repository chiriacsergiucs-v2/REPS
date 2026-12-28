// Links that open in the system browser, on the person's press only, with one banner when a link cannot be opened.
import { t } from '@reps/i18n';
import { StatusBanner } from '@reps/ui-native';
import { useState, type ReactNode } from 'react';
import { Linking } from 'react-native';

/** `children` draws the buttons and calls `open` from their press. */
export function OpenLinks({ children }: { children: (open: (url: string) => void) => ReactNode }) {
  const [failed, setFailed] = useState(false);
  const open = (url: string) => {
    setFailed(false);
    Linking.openURL(url).catch(() => setFailed(true));
  };
  return (
    <>
      {children(open)}
      {failed ? <StatusBanner tone="error" message={t('error.linkFailed')} /> : null}
    </>
  );
}
