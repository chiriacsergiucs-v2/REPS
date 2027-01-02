// The welcome screen's way in (Task 1076): the kit's primary button, which gives under the finger and has a light run
// over it three times after it appears. The light stops by itself and is left out with Reduce Motion.
import { Button, useTheme } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

const GLINT_WIDTH = 90;

export type GlowButtonProps = {
  /** Already translated label. */
  label: string;
  onPress: () => void;
  /** Lets the light run; false while the button is not shown yet and with Reduce Motion. */
  glint: boolean;
  still: boolean;
};

export function GlowButton({ label, onPress, glint, still }: GlowButtonProps) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const [press] = useState(() => new Animated.Value(1));
  const [run] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!glint || still) return;
    run.setValue(0);
    const pass = Animated.sequence([
      Animated.timing(run, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(500),
    ]);
    // Under the five seconds after which moving content needs its own stop control (WCAG 2.2.2).
    const light = Animated.loop(pass, { iterations: 3 });
    light.start();
    return () => light.stop();
  }, [glint, still, run]);

  const give = (toValue: number) => {
    if (!still) Animated.spring(press, { toValue, speed: 40, bounciness: 8, useNativeDriver: true }).start();
  };
  return (
    <Animated.View
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onTouchStart={() => give(0.96)}
      onTouchEnd={() => give(1)}
      onTouchCancel={() => give(1)}
      style={{ transform: [{ scale: press }] }}
    >
      <Button label={label} onPress={onPress} />
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[StyleSheet.absoluteFill, { borderRadius: theme.radius.pill, overflow: 'hidden' }]}
      >
        <Animated.View
          style={{
            width: GLINT_WIDTH,
            height: '100%',
            transform: [
              {
                translateX: run.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-GLINT_WIDTH * 1.5, Math.max(width, 1) + GLINT_WIDTH * 0.5],
                }),
              },
              { skewX: '-20deg' },
            ],
          }}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="glint" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#ffffff" stopOpacity={0} />
                <Stop offset="0.5" stopColor="#ffffff" stopOpacity={0.45} />
                <Stop offset="1" stopColor="#ffffff" stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#glint)" />
          </Svg>
        </Animated.View>
      </View>
    </Animated.View>
  );
}
