// CMP-002 TopBar: the wordmark link to /jurnal and, when signed in, "Cont" (navigation.md §1).
import type { ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Icon } from '../ui-kit/index.ts';
import { isCurrent, PATHS } from './routes.ts';
import { href, useRouter } from './router.tsx';

export function TopBar({
  signedIn,
  backSlot,
}: {
  signedIn: boolean;
  /** Where the screen's BackControl is drawn. */
  backSlot?: (element: HTMLElement | null) => void;
}): ReactElement {
  const { path } = useRouter();
  // Conexiuni is opened from the account screen, so the profile button stays current on it.
  const inAccount = ['/setari', ...(__FEATURE_F_020__ ? ['/conexiuni'] : []), PATHS.account].some((at) =>
    isCurrent(at, path),
  );
  return (
    <header className="topbar">
      <div {...(backSlot ? { ref: backSlot } : {})} className="topbar__back" />
      <a className="topbar__wordmark" href={href(PATHS.journal)} aria-label={t('shell.homeLink')}>
        <Icon name="dumbbell" size={24} />
        {t('shell.wordmark')}
      </a>
      {signedIn ? (
        <a className="topbar__account" href={href(PATHS.account)} aria-current={inAccount ? 'page' : undefined}>
          <Icon name="person" />
          <span>{t('nav.account')}</span>
        </a>
      ) : null}
    </header>
  );
}
