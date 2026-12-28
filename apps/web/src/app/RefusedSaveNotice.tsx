// The notice of a save that was resent at launch and refused by the server (D-427): one for any number of them, shown
// until the person closes it, also after a reload. It names no content (QG-05).
import { useCallback, useSyncExternalStore, type ReactElement } from 'react';
import { dismissRefusedSaves, hasRefusedSaves, subscribeRefusedSaves } from '@reps/backend';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { Icon } from '../ui-kit/index.ts';

export function RefusedSaveNotice({ accountId }: { accountId: AccountId }): ReactElement {
  const held = useCallback(() => hasRefusedSaves(accountId), [accountId]);
  const shown = useSyncExternalStore(subscribeRefusedSaves, held);
  return (
    <div role="status" className={shown ? 'banner banner--update' : 'banner banner--none'}>
      {shown ? (
        <>
          <Icon name="alert" />
          <span>{t('save.refused')}</span>
          <button type="button" className="btn btn--secondary" onClick={() => void dismissRefusedSaves(accountId)}>
            <span className="btn__label">{t('action.close')}</span>
          </button>
        </>
      ) : null}
    </div>
  );
}
