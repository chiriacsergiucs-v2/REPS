// The update prompt (D-428): shown while a new version waits; "Reîncarcă" activates it and reloads.
import { useSyncExternalStore, type ReactElement } from 'react';
import { t } from '../../platform/i18n/index.ts';
import { Icon } from '../../ui-kit/index.ts';
import { updateStore } from './update.ts';

export function UpdatePrompt(): ReactElement {
  const ready = useSyncExternalStore(updateStore.subscribe, updateStore.hasUpdate, () => false);
  return (
    <div role="status" className={ready ? 'banner banner--update' : 'banner banner--none'}>
      {ready ? (
        <>
          <Icon name="info" />
          <span>{t('update.ready')}</span>
          <button type="button" className="btn btn--secondary" onClick={updateStore.apply}>
            <span className="btn__label">{t('update.reload')}</span>
          </button>
        </>
      ) : null}
    </div>
  );
}
