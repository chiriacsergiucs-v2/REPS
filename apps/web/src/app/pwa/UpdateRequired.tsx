// "Update required" (C-PL-05, D-450, T-245): this build is older than the oldest build the server supports, so the
// shell shows this in place of the screens and no command is sent. "Reîncarcă" activates a waiting new version or
// reloads the page.
import { ScreenTitle } from '../../ui-kit/index.ts';
import { useEffect, useRef, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { updateStore } from './update.ts';

export function UpdateRequired(): ReactElement {
  // It replaces the screens without a route change, so it moves focus to its own heading.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => ref.current?.querySelector('h1')?.focus(), []);
  return (
    <section ref={ref} className="screen">
      <ScreenTitle>{t('update.required.title')}</ScreenTitle>
      <p>{t('update.required.body')}</p>
      <button
        type="button"
        className="btn btn--primary"
        onClick={() => (updateStore.hasUpdate() ? updateStore.apply() : window.location.reload())}
      >
        <span className="btn__label">{t('update.reload')}</span>
      </button>
    </section>
  );
}
