// CMP-061 AccountPanel (components.md): the account's address, the links of the enabled features and "Ieși din cont".
import type { ReactElement } from 'react';
import { t, type MessageKey } from '../../../platform/i18n/index.ts';
import { Button, ListRow } from '../../../ui-kit/index.ts';

export interface AccountPanelProps {
  email: string | null;
  links: ReadonlyArray<{ to: string; labelKey: MessageKey }>;
  onSignOut(): void;
}

export function AccountPanel({ email, links, onSignOut }: AccountPanelProps): ReactElement {
  return (
    <>
      <div className="card account__panel">
        <p className="account__who">{email === null ? t('state.loading') : t('account.signedInAs', { email })}</p>
        {links.length > 0 ? (
          <nav aria-label={t('account.title')} className="account__links">
            <ul className="list">
              {links.map((link) => (
                <li key={link.to}>
                  <ListRow to={link.to} title={t(link.labelKey)} />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
      <div className="account__signout">
        <Button variant="secondary" onPress={onSignOut}>
          {t('account.signOut')}
        </Button>
      </div>
    </>
  );
}
