import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Surface } from './Surface.tsx';
import { AppText } from './AppText.tsx';
import { Icon } from './Icon.tsx';
import { useInList } from './List.tsx';
import { notePress } from './modal-focus.ts';
import { useTheme } from './theme.tsx';
import { MIN_TARGET } from './target.ts';

export type ListRowProps = {
  /** Already translated title and optional second line. */
  title: string;
  subtitle?: string;
  /** A pressable row when set. */
  onPress?: () => void;
  /** A held press on a pressable row; give the same action a visible control too (QG-16). */
  onLongPress?: (() => void) | undefined;
  /** What sits at the row's end (a value, a chevron); the caller builds it. */
  trailing?: ReactNode;
};

/**
 * A card row with a title, an optional second line and an optional trailing element. A pressable row is named by both
 * lines; the trailing element sits beside the pressable area, so a screen reader reaches it on its own.
 */
export function ListRow({ title, subtitle, onPress, onLongPress, trailing }: ListRowProps) {
  const theme = useTheme();
  // A row of a List shares the list's card.
  const Frame = useInList() ? View : Surface;
  const text = (
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160, gap: theme.spacing.space1 }}>
      <AppText>{title}</AppText>
      {subtitle ? (
        <AppText size={14} color="muted">
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
  const style = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.space2,
    paddingVertical: theme.spacing.space2,
    paddingHorizontal: theme.spacing.space4,
    minHeight: MIN_TARGET + theme.spacing.space2,
  } as const;
  if (!onPress) {
    return (
      <Frame style={{ ...style, flexWrap: 'wrap' }}>
        {text}
        {trailing}
      </Frame>
    );
  }
  return (
    <Frame style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')}
        onPress={(event) => {
          notePress(event);
          onPress();
        }}
        onLongPress={onLongPress}
        style={({ pressed }) => ({ ...style, flex: 1, opacity: pressed ? 0.6 : 1 })}
      >
        {text}
        {trailing ? null : <Icon name="chevron-right" color={theme.colors.muted} />}
      </Pressable>
      {trailing ? <View style={{ paddingRight: theme.spacing.space2 }}>{trailing}</View> : null}
    </Frame>
  );
}
