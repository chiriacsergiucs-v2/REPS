// CMP-004 StatusBanner: a full-width strip under the top bar while offline or after the session expired.
import type { ReactElement } from 'react';
import { t } from '../platform/i18n/index.ts';
import { Icon } from '../ui-kit/index.ts';

export function StatusBanner({ status }: { status: 'offline' | 'expired' | null }): ReactElement {
  return (
    <div role="status" className={status ? `banner banner--${status}` : 'banner banner--none'}>
      {status ? (
        <>
          <Icon name={status === 'offline' ? 'alert' : 'info'} />
          <span>{t(status === 'offline' ? 'banner.offline' : 'auth.expired')}</span>
        </>
      ) : null}
    </div>
  );
}
