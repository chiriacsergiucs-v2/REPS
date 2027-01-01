// CMP-002 TopBar: the wordmark link to /jurnal and, when signed in, "Cont" (navigation.md §1).
import type { ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Icon } from '../ui-kit/index.ts';
import { isCurrent, PATHS } from './routes.ts';
import { href, useRouter } from './router.tsx';

export function TopBar({ signedIn }: { signedIn: boolean }): ReactElement {
  const { path } = useRouter();
  const inAccount = isCurrent(PATHS.account, path) || isCurrent('/setari', path);
  return (
    <header className="topbar">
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
