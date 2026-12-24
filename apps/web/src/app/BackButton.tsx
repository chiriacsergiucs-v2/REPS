// The shared "Înapoi" control bound to the router (UI-D22): back when the previous entry is the parent, otherwise replace
// with the parent. `WithBack` puts it above a screen that does not draw its own.
import type { ReactElement, ReactNode } from 'react';
import { t } from '@reps/i18n';
import { BackControl } from '../ui-kit/index.ts';
import { parentOf } from './routes.ts';
import { useBack, useRouter } from './router.tsx';

export function BackButton({ parent }: { parent?: string }): ReactElement {
  const { path } = useRouter();
  const back = useBack(parent ?? parentOf(path));
  return <BackControl label={t('action.back')} onPress={back} />;
}

export function WithBack({ parent, children }: { parent: string; children: ReactNode }): ReactElement {
  return (
    <div className="screen">
      <BackButton parent={parent} />
      {children}
    </div>
  );
}
