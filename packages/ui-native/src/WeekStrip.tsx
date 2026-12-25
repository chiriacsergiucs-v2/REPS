import { Pressable, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { KitStateView, READY, type KitState } from './KitState.tsx';
import { useTheme } from './theme.tsx';
import { MIN_TARGET } from './target.ts';

export type WeekDay = {
  /** Civil date, YYYY-MM-DD. */
  date: string;
  weekday: string;
  dayNumber: string;
  status: 'none' | 'logged' | 'goal';
  /** Already translated full name of the day and its state; the accessible name of the day. */
  statusText: string;
};

export type WeekStripProps = {
  label: string;
  days: readonly WeekDay[];
  selected: string;
  onSelect: (date: string) => void;
  state?: KitState;
  disabled?: boolean;
};

/** CMP-220 WeekStrip (Task 754): seven days in a row; each day's state is in its name, the dot only repeats it. */
export function WeekStrip({ label, days, selected, onSelect, state = READY, disabled = false }: WeekStripProps) {
  const theme = useTheme();
  if (state.kind !== 'ready') {
    return (
      <View accessibilityLabel={label}>
        <KitStateView state={state} />
      </View>
    );
  }
  return (
    <View
      accessibilityLabel={label}
      style={{ flexDirection: 'row', gap: theme.spacing.space1, opacity: disabled ? 0.55 : 1 }}
    >
      {days.map((day) => {
        const current = day.date === selected;
        const mark =
          day.status === 'goal' ? theme.colors.brand : day.status === 'logged' ? theme.colors.fresh : 'transparent';
        return (
          <Pressable
            key={day.date}
            accessibilityRole="button"
            accessibilityLabel={day.statusText}
            accessibilityState={{ selected: current, disabled }}
            onPress={() => {
              if (!disabled) onSelect(day.date);
            }}
            style={{
              flex: 1,
              minHeight: MIN_TARGET,
              alignItems: 'center',
              gap: theme.spacing.space1,
              paddingVertical: theme.spacing.space2,
              borderRadius: theme.radius.md,
              borderWidth: 1,
              borderColor: current ? theme.colors.cardBorder : 'transparent',
              backgroundColor: current ? theme.colors.surface200 : 'transparent',
            }}
          >
            <AppText variant="caption" color="muted">
              {day.weekday}
            </AppText>
            <AppText>{day.dayNumber}</AppText>
            {/* Logged is a hollow ring and goal a filled dot, so the two do not differ by colour only (WCAG 1.4.1). */}
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: theme.radius.pill,
                borderWidth: 2,
                // Brand and fresh are under 3:1 on a light surface: the edge there is the control border (WCAG 1.4.11).
                borderColor: theme.scheme === 'light' && day.status !== 'none' ? theme.colors.controlBorder : mark,
                backgroundColor: day.status === 'goal' ? mark : 'transparent',
              }}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
