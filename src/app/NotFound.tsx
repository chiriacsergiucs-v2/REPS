// SCR-003 Page not found (screens.md): the h1 and one link, to the journal when signed in, to sign-in otherwise.
import type { ReactElement } from 'react';
import { t } from '../platform/i18n/index.ts';
import { PATHS } from './routes.ts';
import { href } from './router.tsx';
import { useServices } from './services.tsx';
import { ScreenTitle } from './ScreenTitle.tsx';

export function NotFound(): ReactElement {
  const { account } = useServices();
  return (
    <div className="screen screen--centred">
      {/* The h1 is the empty state's message (screens.md SCR-003 has no other copy), so the kit's empty-state surface is
          used directly around it rather than EmptyState, which would repeat the title in a paragraph. */}
      <div className="empty-state">
        <ScreenTitle>{t('notFound.title')}</ScreenTitle>
        <a className="btn btn--primary" href={href(account ? PATHS.journal : PATHS.signIn)}>
          <span className="btn__label">{account ? t('notFound.home') : t('nav.signIn')}</span>
        </a>
      </div>
    </div>
  );
}
