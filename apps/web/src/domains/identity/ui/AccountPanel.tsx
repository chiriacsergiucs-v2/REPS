// CMP-061 AccountPanel (components.md): the account's address, the links of the enabled features and "Ieși din cont".
import type { ReactElement, ReactNode } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { Button, ListRow } from '../../../ui-kit/index.ts';
import './identity.css';

export interface AccountPanelProps {
  email: string | null;
  links: ReadonlyArray<{ to: string; labelKey: MessageKey }>;
  onSignOut(): void;
  /** The screen's settings sections, between the links and the sign-out, which closes the screen. */
  children?: ReactNode;
}

export function AccountPanel({ email, links, onSignOut, children }: AccountPanelProps): ReactElement {
  return (
    <>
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
      {children}
      <Button variant="secondary" onPress={onSignOut}>
        {t('account.signOut')}
      </Button>
    </>
  );
}
