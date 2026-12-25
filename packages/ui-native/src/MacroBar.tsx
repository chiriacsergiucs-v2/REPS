import { View } from 'react-native';
import { AppText } from './AppText.tsx';
import { KitStateView, READY, type KitState } from './KitState.tsx';
import { useTheme, type BarTone } from './theme.tsx';

export type MacroBarProps = {
  label: string;
  /** Already formatted, for example "92 / 140 g". */
  valueText: string;
  /** Reached share of the target, 1 = the target. */
  fraction: number;
  tone?: BarTone;
  state?: KitState;
  disabled?: boolean;
};

/** The share of the bar that is drawn: 0..1, 0 for a value that is not a number (the same rule as the web kit). */
export function drawnFraction(fraction: number): number {
  return Number.isFinite(fraction) ? Math.min(Math.max(fraction, 0), 1) : 0;
}

/** CMP-218 MacroBar (Task 754): one nutrient against its target; the bar is decorative, the text carries the value. */
export function MacroBar({
  label,
  valueText,
  fraction,
  tone = 'brand',
  state = READY,
  disabled = false,
}: MacroBarProps) {
  const theme = useTheme();
  return (
    <View
      accessible={state.kind === 'ready'}
      accessibilityLabel={state.kind === 'ready' ? `${label}, ${valueText}` : undefined}
      accessibilityState={{ disabled, busy: state.kind === 'loading' }}
      style={{ gap: theme.spacing.space1, opacity: disabled ? 0.55 : 1 }}
    >
      <View
        style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: theme.spacing.space1 }}
      >
        <AppText variant="caption">{label}</AppText>
        {state.kind === 'ready' ? (
          <AppText variant="caption" color="muted">
            {valueText}
          </AppText>
        ) : null}
      </View>
      {state.kind === 'ready' ? (
        <View
          importantForAccessibility="no-hide-descendants"
          style={{
            height: 10,
            borderRadius: theme.radius.pill,
            backgroundColor: theme.colors.cardBorder,
            // The card border and the light tones are under 3:1: the track and the fill's end have an edge (WCAG 1.4.11).
            borderWidth: 1,
            borderColor: theme.colors.controlBorder,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              height: '100%',
              width: `${drawnFraction(fraction) * 100}%`,
              borderRadius: theme.radius.pill,
              backgroundColor: theme.colors[tone],
              borderRightWidth: drawnFraction(fraction) > 0 ? 1 : 0,
              borderColor: theme.colors.controlBorder,
            }}
          />
        </View>
      ) : (
        <KitStateView state={state} />
      )}
    </View>
  );
}
export type { BarTone };
