import { Switch, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { useTheme } from './theme.tsx';

export type ToggleRowProps = {
  /** Already translated label and optional hint line. */
  label: string;
  hint?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
};

/** A card row with a label, an optional hint and a switch; the label is also the switch's accessibility label. */
export function ToggleRow({ label, hint, value, onValueChange, disabled = false }: ToggleRowProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.space2,
        padding: theme.spacing.space4,
        borderRadius: theme.radius.lg,
        borderWidth: 1,
        borderColor: theme.colors.cardBorder,
        backgroundColor: theme.colors.surface200,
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
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ true: theme.colors.brand, false: theme.colors.cardBorder }}
      />
    </View>
  );
}
