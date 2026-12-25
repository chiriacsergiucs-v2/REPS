import { Pressable, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { KitStateView, READY, type KitState } from './KitState.tsx';
import { Surface } from './Surface.tsx';
import { useTheme } from './theme.tsx';

export type Trend = { direction: 'up' | 'down' | 'flat'; text: string };

export type StatTileProps = {
  label: string;
  /** Already formatted value. */
  value: string;
  unit?: string;
  trend?: Trend;
  state?: KitState;
  disabled?: boolean;
  onPress?: () => void;
};

const ARROW = { up: '↑', down: '↓', flat: '→' } as const;

/** CMP-217 StatTile (Task 754): one figure with its label, unit and an optional trend in words. */
export function StatTile({ label, value, unit, trend, state = READY, disabled = false, onPress }: StatTileProps) {
  const theme = useTheme();
  const body = (
    <Surface style={{ padding: theme.spacing.space4, gap: theme.spacing.space1, opacity: disabled ? 0.55 : 1 }}>
      <AppText variant="caption" color="muted">
        {label}
      </AppText>
      {state.kind === 'ready' ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: theme.spacing.space1 }}>
            <AppText variant="display">{value}</AppText>
            {unit ? <AppText color="muted">{unit}</AppText> : null}
          </View>
          {trend ? (
            <AppText variant="caption" color="muted">
              {[ARROW[trend.direction], trend.text].join(' ')}
            </AppText>
          ) : null}
        </>
      ) : (
        <KitStateView state={state} />
      )}
    </Surface>
  );
  if (onPress && state.kind === 'ready') {
    const name = [label, value, unit, trend?.text].filter(Boolean).join(', ');
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityState={{ disabled }}
        onPress={() => {
          if (!disabled) onPress();
        }}
      >
        {body}
      </Pressable>
    );
  }
  return body;
}
