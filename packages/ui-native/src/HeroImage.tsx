import { Image, View } from 'react-native';
import { ART, type ArtName } from './art.ts';
import { useTheme } from './theme.tsx';

export type { ArtName };
export type HeroImageProps = {
  art: ArtName;
  /** `banner` spans the width; `thumb` is the small square beside or above a title. */
  variant: 'banner' | 'thumb';
};

const THUMB = 88;

/**
 * A Watercolor painting (ADR-062), the web's HeroImage. Decorative: it never carries meaning, so screen readers skip it.
 * The paintings are on white paper: the zoom crops the paper's border and the dark theme dims them.
 */
export function HeroImage({ art, variant }: HeroImageProps) {
  const theme = useTheme();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { borderRadius: theme.radius.lg, overflow: 'hidden' },
        variant === 'banner' ? { width: '100%', aspectRatio: 2.5 } : { width: THUMB, height: THUMB },
      ]}
    >
      <Image
        source={ART[art]}
        resizeMode="cover"
        style={{
          width: '100%',
          height: '100%',
          transform: [{ scale: 1.2 }],
          opacity: theme.scheme === 'dark' ? 0.85 : 1,
        }}
      />
    </View>
  );
}
