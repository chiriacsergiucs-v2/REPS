// A fixed layout (F-098, ADR-053; web: app/dashboard/PresetDashboard.tsx): Training First below the workouts and
// Progress Hub on its own tab. The client home's widgets in the preset's order; editing stays on the home screen.
import { presetLayout, type PresetId } from '@reps/shared/dashboard-presets';
import { t } from '@reps/i18n';
import { FOOD_TODAY } from '@reps/shared/dashboard-specs';
import { ESTIMATED_1RM, TRAINER_NOTE } from '@reps/shared/dashboard-specs-more';
import { AppText, Surface, useTheme } from '@reps/ui-native';
import { useWindowDimensions, View } from 'react-native';
import { CLIENT_HOME_REGISTRY } from './registries.ts';
import { FoodRow, LatestOneRM, RecentTrainerNotes } from './views-more.tsx';
import { CLIENT_HOME_VIEWS } from './views.tsx';

export function PresetList({ preset, omit = [] }: { preset: PresetId; omit?: readonly string[] }) {
  const theme = useTheme();
  // At a large font a half-width widget clips its text (1.4.4).
  const { fontScale } = useWindowDimensions();
  const widgets = presetLayout(preset, CLIENT_HOME_REGISTRY).widgets.filter((w) => !omit.includes(w.type));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
      {widgets.map((placement) => {
        const view = CLIENT_HOME_VIEWS[placement.type];
        // Progress Hub draws food as one row and the trainer's note with its text.
        const content =
          placement.type === ESTIMATED_1RM.type ? (
            <LatestOneRM />
          ) : preset === 'progress' && placement.type === FOOD_TODAY.type ? (
            <FoodRow />
          ) : preset === 'progress' && placement.type === TRAINER_NOTE.type ? (
            <RecentTrainerNotes />
          ) : (
            view?.render(placement)
          );
        return view ? (
          <View key={placement.id} style={{ width: placement.size === 'S' && fontScale <= 1.3 ? '48.5%' : '100%' }}>
            <Surface
              style={{
                padding: placement.size === 'S' ? theme.spacing.space4 : theme.spacing.space6,
                gap: theme.spacing.space2,
                flexGrow: 1,
              }}
            >
              <AppText accessibilityRole="header" color="muted">
                {preset === 'progress' && placement.type === FOOD_TODAY.type ? t('journal.food.heading') : view.title()}
              </AppText>
              {content}
            </Surface>
          </View>
        ) : null;
      })}
    </View>
  );
}
