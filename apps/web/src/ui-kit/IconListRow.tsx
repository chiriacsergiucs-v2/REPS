// A ListRow that starts with an icon in a tinted circle: the navigation rows of the Watercolor screens (ADR-062).
import type { ReactElement } from 'react';
import type { IconName } from './Icon.tsx';
import { ListRow } from './ListRow.tsx';

export interface IconListRowProps {
  icon: IconName;
  /** Already translated title and optional second line. */
  label: string;
  detail?: string;
  /** A ready href: the row is a link. */
  to?: string;
  /** The row is a button. */
  onClick?: () => void;
}

export function IconListRow({ icon, label, detail, to, onClick }: IconListRowProps): ReactElement {
  return (
    <ListRow
      icon={icon}
      title={label}
      {...(detail === undefined ? {} : { meta: detail })}
      {...(to === undefined ? {} : { to })}
      {...(onClick === undefined ? {} : { onPress: onClick })}
    />
  );
}
