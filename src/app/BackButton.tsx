// The in-app "Înapoi" control (the Ritm design-system artifact; UI-D22): a text button with a chevron at the top of main.
import type { ReactElement } from 'react';
import { t } from '../platform/i18n/index.ts';
import { Icon } from '../ui-kit/index.ts';
import { parentOf } from './routes.ts';
import { useBack, useRouter } from './router.tsx';

export function BackButton({ parent }: { parent?: string }): ReactElement {
  const { path } = useRouter();
  const back = useBack(parent ?? parentOf(path));
  return (
    <button type="button" className="btn btn--text back" onClick={back}>
      <Icon name="chevron-left" />
      <span className="btn__label">{t('action.back')}</span>
    </button>
  );
}
