// CMP-021 ListRow: a full-width link or button (min 56 px) with a title and meta; trailing content (a menu) is a
// separate hit area. `to` is a ready href built from the route constants (navigation.md UI-D02).
import type { HTMLAttributes, ReactElement, ReactNode } from 'react';
import { Icon, type IconName } from './Icon.tsx';

export interface ListRowProps {
  to?: string;
  /** A glyph in a tinted circle before the text. */
  icon?: IconName;
  /** The colour of the icon and its circle; `brand` (blue) when absent. */
  iconTone?: 'brand' | 'fresh' | 'accent';
  onPress?: () => void;
  /** A row that is a toggle (aria-pressed); only with `onPress`. */
  pressed?: boolean;
  title: string;
  meta?: string;
  trailing?: ReactNode;
  /** Extra events of the link only, never the trailing content (e.g. a long press). */
  linkProps?: HTMLAttributes<HTMLAnchorElement>;
}

export function ListRow({
  to,
  icon,
  iconTone = 'brand',
  onPress,
  pressed,
  title,
  meta,
  trailing,
  linkProps,
}: ListRowProps): ReactElement {
  const body = (
    <>
      {icon ? (
        <span className={iconTone === 'brand' ? 'row__icon' : `row__icon row__icon--${iconTone}`}>
          <Icon name={icon} />
        </span>
      ) : null}
      <span className="row__text">
        <span className="row__title">{title}</span>
        {meta ? (
          <>
            {' '}
            <span className="row__meta">{meta}</span>
          </>
        ) : null}
      </span>
      {to ? <Icon name="chevron-right" /> : null}
    </>
  );
  return (
    <div className="row">
      {to ? (
        <a {...linkProps} className="row__main" href={to}>
          {body}
        </a>
      ) : onPress ? (
        <button type="button" className="row__main" aria-pressed={pressed} onClick={onPress}>
          {body}
        </button>
      ) : (
        <div className="row__main">{body}</div>
      )}
      {trailing ? <div className="row__trailing">{trailing}</div> : null}
    </div>
  );
}
