// CMP-021 ListRow: a full-width link or button (min 56 px) with a title and meta; trailing content (a menu) is a
// separate hit area. `to` is a ready href built from the route constants (navigation.md UI-D02).
import type { ReactElement, ReactNode } from 'react';
import { Icon } from './Icon.tsx';

export interface ListRowProps {
  to?: string;
  onPress?: () => void;
  title: string;
  meta?: string;
  trailing?: ReactNode;
}

export function ListRow({ to, onPress, title, meta, trailing }: ListRowProps): ReactElement {
  const body = (
    <>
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
        <a className="row__main" href={to}>
          {body}
        </a>
      ) : onPress ? (
        <button type="button" className="row__main" onClick={onPress}>
          {body}
        </button>
      ) : (
        <div className="row__main">{body}</div>
      )}
      {trailing ? <div className="row__trailing">{trailing}</div> : null}
    </div>
  );
}
