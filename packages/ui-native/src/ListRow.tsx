import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { useTheme } from './theme.tsx';

export type ListRowProps = {
  /** Already translated title and optional second line. */
  title: string;
  subtitle?: string;
  /** A pressable row when set. */
  onPress?: () => void;
  /** What sits at the row's end (a value, a chevron); the caller builds it. */
  trailing?: ReactNode;
};

/** A card row with a title, an optional second line and an optional trailing element. */
export function ListRow({ title, subtitle, onPress, trailing }: ListRowProps) {
  const theme = useTheme();
  const body = (
    <>
      <View style={{ flex: 1, gap: theme.spacing.space1 }}>
        <AppText>{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color="muted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </>
  );
  const style = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.space2,
    padding: theme.spacing.space4,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    backgroundColor: theme.colors.surface200,
  } as const;
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={style}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}
