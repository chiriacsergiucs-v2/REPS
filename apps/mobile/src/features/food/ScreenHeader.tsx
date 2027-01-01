// A screen's title with its small painting (web: `.screen-header` with a HeroImage thumb; ADR-062).
import { AppText, HeroImage, useTheme, type ArtName } from '@reps/ui-native';
import { View } from 'react-native';

export function ScreenHeader({ title, art }: { title: string; art: ArtName }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
      <AppText variant="title" accessibilityRole="header" shrink>
        {title}
      </AppText>
      <View style={{ marginLeft: 'auto' }}>
        <HeroImage art={art} variant="thumb" />
      </View>
    </View>
  );
}
