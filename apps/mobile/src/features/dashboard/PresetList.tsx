// A fixed layout (F-098, ADR-053; web: app/dashboard/PresetDashboard.tsx): Training First below the workouts and
// Progress Hub on its own tab. The client home's widgets in the preset's order; editing stays on the home screen.
import { presetLayout, type PresetId } from '@reps/shared/dashboard-presets';
import { ESTIMATED_1RM } from '@reps/shared/dashboard-specs-more';
import { AppText, Surface, useTheme } from '@reps/ui-native';
import { useWindowDimensions, View } from 'react-native';
import { CLIENT_HOME_REGISTRY } from './registries.ts';
import { LatestOneRM } from './views-more.tsx';
import { CLIENT_HOME_VIEWS } from './views.tsx';

export function PresetList({
  preset,
  omit = [],
  column = false,
}: {
  preset: PresetId;
  omit?: readonly string[];
  /** Progres (Watercolor drawing): one column, one card per block, 24px between cards and inside them. */
  column?: boolean;
}) {
  const theme = useTheme();
  // At a large font a half-width widget clips its text (1.4.4).
  const { fontScale } = useWindowDimensions();
  const widgets = presetLayout(preset, CLIENT_HOME_REGISTRY).widgets.filter((w) => !omit.includes(w.type));
  const roomy = column ? theme.spacing.space6 : theme.spacing.space2;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: roomy }}>
      {widgets.map((placement) => {
        const view = CLIENT_HOME_VIEWS[placement.type];
        const content = placement.type === ESTIMATED_1RM.type ? <LatestOneRM /> : view?.render(placement);
        const half = !column && placement.size === 'S' && fontScale <= 1.3;
        const inset = column ? theme.spacing.space6 : theme.spacing.space4;
        return view ? (
          <View key={placement.id} style={{ width: half ? '48.5%' : '100%' }}>
            <Surface style={{ padding: inset, gap: theme.spacing.space2, flexGrow: 1 }}>
              <AppText accessibilityRole="header" color="muted">
                {view.title()}
              </AppText>
              {content}
            </Surface>
          </View>
        ) : null;
      })}
    </View>
  );
}
