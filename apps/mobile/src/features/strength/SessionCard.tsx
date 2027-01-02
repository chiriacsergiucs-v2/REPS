// One confirmed session in the history of the workouts screen, as drawn: title and duration pill, date line, counts.
import { AppText, Icon, Surface, useTheme } from '@reps/ui-native';
import { Pressable, View } from 'react-native';

const TONES = ['brand', 'fresh', 'accent'] as const;

export function SessionCard({
  index,
  title,
  when,
  duration,
  exercises,
  sets,
  detail,
  tag = null,
  onPress,
}: {
  /** The place in the list: it picks the colour of the duration pill. */
  index: number;
  title: string;
  when: string;
  duration: string | null;
  exercises: string;
  sets: string;
  detail: string;
  /** Already translated mark of the session, e.g. a new trainer note. */
  tag?: string | null;
  onPress: () => void;
}) {
  const theme = useTheme();
  const tone = theme.colors[TONES[index % TONES.length] ?? 'brand'];
  const row = { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 } as const;
  return (
    <Surface>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, when, duration, exercises, sets, detail, tag].filter(Boolean).join(', ')}
        onPress={onPress}
        style={({ pressed }) => ({
          padding: theme.spacing.space4,
          gap: theme.spacing.space2,
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <View style={{ ...row, alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flexShrink: 1 }}>
            <AppText weight="600">{title}</AppText>
          </View>
          {duration ? (
            <View style={{ paddingHorizontal: theme.spacing.space2, paddingVertical: theme.spacing.space1 }}>
              <View
                style={{
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  bottom: 0,
                  left: 0,
                  borderRadius: theme.radius.pill,
                  backgroundColor: tone,
                  opacity: 0.14,
                }}
              />
              <AppText variant="caption">{duration}</AppText>
            </View>
          ) : null}
        </View>
        {when ? (
          <AppText size={14} color="muted">
            {when}
          </AppText>
        ) : null}
        <View style={{ ...row, flexWrap: 'wrap', columnGap: theme.spacing.space4 }}>
          <View style={row}>
            <Icon name="dumbbell" color={theme.colors.brand} />
            <AppText variant="caption">{exercises}</AppText>
          </View>
          <View style={row}>
            <Icon name="history" color={theme.colors.fresh} />
            <AppText variant="caption">{sets}</AppText>
          </View>
        </View>
        {tag ? (
          <AppText variant="caption" color="focus" weight="700">
            {tag}
          </AppText>
        ) : null}
        {detail ? (
          <AppText size={14} color="muted">
            {detail}
          </AppText>
        ) : null}
      </Pressable>
    </Surface>
  );
}
