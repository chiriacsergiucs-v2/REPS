// CMP-003 PrimaryNav: one DOM; a bottom bar below 1024 px and a rail from 1024 px, switched by CSS only. The current
// item has aria-current="page" and a 3 px --primary bar (UI-D28); labels wrap and are never truncated (UI-D29).
import { useLayoutEffect, useRef, type ReactElement, type RefObject } from 'react';
import { t } from '../platform/i18n/index.ts';
import { Icon } from '../ui-kit/index.ts';
import { isCurrent, type NavItem } from './routes.ts';
import { href } from './router.tsx';

export interface PrimaryNavProps {
  items: ReadonlyArray<NavItem>;
  path: string;
}

/**
 * The bottom bar can grow when labels wrap at 200% text (design-system.md §8): its height is published as --nav-h so
 * the main padding, the scroll padding and the toast follow it. In the rail layout the bar is not at the bottom and the
 * variable is removed.
 */
function useNavHeight(ref: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    const root = document.documentElement;
    const publish = () => {
      if (getComputedStyle(nav).position === 'fixed') root.style.setProperty('--nav-h', `${nav.offsetHeight}px`);
      else root.style.removeProperty('--nav-h');
    };
    publish();
    if (typeof ResizeObserver === 'undefined') return () => root.style.removeProperty('--nav-h');
    const observer = new ResizeObserver(publish);
    observer.observe(nav);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--nav-h');
    };
  }, [ref]);
}

export function PrimaryNav({ items, path }: PrimaryNavProps): ReactElement {
  const ref = useRef<HTMLElement>(null);
  useNavHeight(ref);
  return (
    <nav className="nav" aria-label={t('nav.primary')} ref={ref}>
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
