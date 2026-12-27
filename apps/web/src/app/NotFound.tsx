// SCR-003 Page not found (screens.md): the h1 and one link, to the journal when signed in, to sign-in otherwise.
import { ScreenTitle } from '../ui-kit/index.ts';
import type { ReactElement } from 'react';
import { t } from '@reps/i18n';
import { PATHS } from './routes.ts';
import { href } from './router.tsx';
import { useServices } from './services.tsx';

export function NotFound(): ReactElement {
  const { account } = useServices();
  return (
    <div className="screen screen--centred">
      <ScreenTitle>{t('notFound.title')}</ScreenTitle>
      {account ? (
        <a className="link" href={href(PATHS.journal)}>
          {t('notFound.home')}
        </a>
      ) : (
        <a className="link" href={href(PATHS.signIn)}>
          {t('nav.signIn')}
        </a>
      )}
    </div>
  );
}
