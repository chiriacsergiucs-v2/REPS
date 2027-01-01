import type { IconName } from '@reps/tokens/icons';
import { ListRow } from './ListRow.tsx';

export type IconListRowProps = {
  icon: IconName;
  /** Already translated title and optional second line. */
  label: string;
  detail?: string | undefined;
  /** A pressable row when set. */
  onClick?: (() => void) | undefined;
};

/** A ListRow that starts with an icon in a tinted circle: the web's IconListRow. */
export function IconListRow({ icon, label, detail, onClick }: IconListRowProps) {
  return (
    <ListRow
      icon={icon}
      title={label}
      {...(detail === undefined ? {} : { subtitle: detail })}
      {...(onClick === undefined ? {} : { onPress: onClick })}
    />
  );
}
