// CMP-003 PrimaryNav: one DOM; a floating bar below 1024 px and a rail from 1024 px, switched by CSS only
// (ui-kit/shell.css). The current item has aria-current="page" and an outlined, tinted pill with a bolder label
// (drawing UI-004); labels wrap and are never truncated (UI-D29).
import type { ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Icon } from '../ui-kit/index.ts';
import { isCurrent, type NavItem } from './routes.ts';
import { href } from './router.tsx';

export interface PrimaryNavProps {
  items: ReadonlyArray<NavItem>;
  path: string;
}

export function PrimaryNav({ items, path }: PrimaryNavProps): ReactElement {
  return (
    <nav className="nav" aria-label={t('nav.primary')}>
      <ul className="nav__list">
        {items.map((item) => {
          const current = isCurrent(item.to, path);
          const linkClass = current ? 'nav__link nav__link--current' : 'nav__link';
          return (
            <li key={item.to} className="nav__item">
              <a className={linkClass} href={href(item.to)} aria-current={current ? 'page' : undefined}>
                <span className="nav__icon">
                  <Icon name={item.icon} size={24} />
                </span>
                <span className="nav__label">{t(item.labelKey)}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
