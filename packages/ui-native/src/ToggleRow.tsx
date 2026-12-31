import { Pressable, Switch, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { useInList } from './List.tsx';
import { MIN_TARGET } from './target.ts';
import { Surface } from './Surface.tsx';
import { useTheme } from './theme.tsx';

export type ToggleRowProps = {
  /** Already translated label and optional hint line. */
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
};

/**
 * A card row with a label, an optional hint and a switch; the label is also the switch's accessibility label. A touch
 * anywhere on the row toggles; screen readers get the switch only.
 */
export function ToggleRow({ label, hint, value, onValueChange, disabled = false }: ToggleRowProps) {
  const theme = useTheme();
  const Frame = useInList() ? View : Surface;
  return (
    <Frame>
      <Pressable
        accessible={false}
        focusable={false}
        disabled={disabled}
        onPress={() => onValueChange(!value)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.space2,
          minHeight: MIN_TARGET + theme.spacing.space2,
          paddingVertical: theme.spacing.space2,
          paddingHorizontal: theme.spacing.space4,
        }}
      >
        <View style={{ flex: 1, gap: theme.spacing.space1 }}>
          <AppText>{label}</AppText>
          {hint ? (
            <AppText variant="caption" color="muted">
              {hint}
            </AppText>
          ) : null}
        </View>
        <Switch
          accessibilityLabel={label}
          accessibilityHint={hint}
          value={value}
          onValueChange={onValueChange}
          disabled={disabled}
          trackColor={{ true: theme.colors.focus, false: theme.colors.controlBorder }}
          ios_backgroundColor={theme.colors.controlBorder}
        />
      </Pressable>
    </Frame>
  );
}
