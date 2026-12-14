// "Update required" (C-PL-05, D-450, T-245): this build is older than the oldest build the server supports, so the
// shell shows this in place of the screens and no command is sent. "Reîncarcă" activates a waiting new version or
// reloads the page.
import type { ReactElement } from 'react';
import { t } from '../../platform/i18n/index.ts';
import { updateStore } from './update.ts';

export function UpdateRequired(): ReactElement {
  return (
    <section className="screen">
      <h1 tabIndex={-1} className="screen__title">
        {t('update.required.title')}
      </h1>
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
