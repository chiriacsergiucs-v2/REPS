import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Surface } from './Surface.tsx';
import { AppText } from './AppText.tsx';
import { CHEVRON } from './marks.ts';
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
  const text = (
    <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 160, gap: theme.spacing.space1 }}>
      <AppText>{title}</AppText>
      {subtitle ? (
        <AppText variant="caption" color="muted">
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
  const style = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.space2,
    padding: theme.spacing.space4,
  } as const;
  if (!onPress) {
    return (
      <Surface style={{ ...style, flexWrap: 'wrap' }}>
        {text}
        {trailing}
      </Surface>
    );
  }
  return (
    <Surface style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, subtitle].filter(Boolean).join(', ')}
        onPress={(event) => {
          notePress(event);
          onPress();
        }}
        onLongPress={onLongPress}
        style={({ pressed }) => ({ ...style, flex: 1, minHeight: MIN_TARGET, opacity: pressed ? 0.6 : 1 })}
      >
        {text}
        {trailing ? null : <AppText color="muted">{CHEVRON}</AppText>}
      </Pressable>
      {trailing ? <View style={{ paddingRight: theme.spacing.space4 }}>{trailing}</View> : null}
    </Surface>
  );
}
