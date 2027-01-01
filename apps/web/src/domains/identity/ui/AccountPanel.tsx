// CMP-061 AccountPanel (components.md): the account's address, the links of the enabled features and "Ieși din cont".
import type { ReactElement, ReactNode } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { Button, Card, ListRow } from '../../../ui-kit/index.ts';
import './identity.css';

/** The titled groups of the account screen, in the order shown. */
const GROUPS = ['data', 'social', 'health', 'settings', 'about'] as const;

export interface AccountLink {
  to: string;
  labelKey: MessageKey;
  /** "Datele mele" when not named. */
  group?: (typeof GROUPS)[number];
}

export interface AccountPanelProps {
  email: string | null;
  links: ReadonlyArray<AccountLink>;
  /** A device setting drawn in the settings card, under its rows. */
  settings?: ReactNode;
  onSignOut(): void;
  /** The screen's settings sections, between the groups and "Despre"; the sign-out closes the screen. */
  children?: ReactNode;
}

export function AccountPanel({ email, links, settings, onSignOut, children }: AccountPanelProps): ReactElement {
  const card = (group: (typeof GROUPS)[number]): ReactElement | null => {
    const rows = links.filter((link) => (link.group ?? 'data') === group);
    const extra = group === 'settings' ? settings : null;
    if (rows.length === 0 && !extra) return null;
    return (
      <Card key={group} title={t(`account.group.${group}`)}>
        {rows.length > 0 ? (
          <ul className="list">
            {rows.map((link) => (
              <li key={link.to}>
                <ListRow to={link.to} title={t(link.labelKey)} />
              </li>
            ))}
          </ul>
        ) : null}
        {extra}
      </Card>
    );
  };
  return (
    <>
      <p className="account__who">{email === null ? t('state.loading') : t('account.signedInAs', { email })}</p>
      <nav aria-label={t('account.title')} className="account__links">
        {GROUPS.filter((group) => group !== 'about').map(card)}
      </nav>
      {children}
      {card('about')}
      <Button variant="secondary" onPress={onSignOut}>
        {t('account.signOut')}
      </Button>
    </>
  );
}
