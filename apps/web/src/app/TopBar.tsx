// CMP-002 TopBar: the wordmark link to /jurnal and, when signed in, "Cont" (navigation.md §1).
import type { ReactElement } from 'react';
import { t } from '../platform/i18n/index.ts';
import { Icon } from '../ui-kit/index.ts';
import { PATHS } from './routes.ts';
import { href } from './router.tsx';

export function TopBar({ signedIn }: { signedIn: boolean }): ReactElement {
  return (
    <header className="topbar">
      <a className="topbar__wordmark" href={href(PATHS.journal)} aria-label={t('shell.homeLink')}>
        {t('shell.wordmark')}
      </a>
      {signedIn ? (
        <a className="topbar__account" href={href(PATHS.account)}>
          <Icon name="person" />
          <span>{t('nav.account')}</span>
        </a>
      ) : null}
    </header>
  );
}
