import { ICON_PATHS, type IconName } from '@reps/tokens/icons';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export type { IconName };

/**
 * CMP-028 Icon: one icon of the shared set in the given colour. Always decorative: it sits beside visible text or inside a
 * named control, so it is hidden from screen readers.
 */
export function Icon({ name, color, size = 20 }: { name: IconName; color: string; size?: 20 | 24 }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      // The drawn dumbbell lies on a diagonal.
      {...(name === 'dumbbell' ? { style: { transform: [{ rotate: '45deg' }] } } : {})}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d={ICON_PATHS[name]} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
