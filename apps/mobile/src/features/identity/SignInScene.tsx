// The barbell above the sign-in form (Task 1074): what the person fills in lights and loads it. The e-mail lights the bar
// (name, @, domain), a valid address lights the collars, each digit of the code sends one plate home, a verified code lifts
// it. It gets counts only, never the address or the code. Decorative: the form says everything it shows, so screen readers
// skip it. Nothing runs at rest: a frame is drawn only while a value moves. With Reduce Motion only the colours change.
import { Canvas, Fill, Shader } from '@shopify/react-native-skia';
import { useReduceMotion, useTheme } from '@reps/ui-native';
import { useEffect } from 'react';
import { PixelRatio, useWindowDimensions, View } from 'react-native';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { BARBELL } from './barbell-shader.ts';

/** How much of each part of an address is there, 0 to 1. */
export type EmailParts = { name: number; at: number; domain: number };

export type SignInSceneProps = {
  email?: EmailParts;
  valid?: boolean;
  /** Digits of the code typed so far; null while the e-mail is asked for. */
  digits?: number | null;
  busy?: boolean;
  /** The last try was refused and nothing was changed since. */
  refused?: boolean;
  done?: boolean;
};

const PLATES = 6;
/** The one camera angle with Reduce Motion: it shows the plates of both sides. */
const STILL_YAW = -0.5;
const NO_EMAIL: EmailParts = { name: 0, at: 0, domain: 0 };
/** How long the lift of a verified code takes. */
export const LIFT_MS = 650;

const OUT = Easing.bezier(0.05, 0.7, 0.1, 1);
const SMOOTH = Easing.bezier(0.2, 0, 0, 1);

/** A theme colour as the shader's linear light. */
const linear = (hex: string): number[] =>
  [1, 3, 5].map((start) => (Number.parseInt(hex.slice(start, start + 2), 16) / 255) ** 2.2);

/** A plate's place from the running count: it overshoots a little and settles. */
const settle = (count: number, plate: number): number => {
  'worklet';
  const x = Math.min(Math.max(count - plate, 0), 1) - 1;
  return 1 + 2.1 * x * x * x + 1.1 * x * x;
};

export function SignInScene({
  email = NO_EMAIL,
  valid = false,
  digits = null,
  busy = false,
  refused = false,
  done = false,
}: SignInSceneProps) {
  const theme = useTheme();
  // The app's own hook knows the setting only after the first frame; Reanimated's knows it at the start.
  const atStart = useReducedMotion();
  const reduce = useReduceMotion() || atStart;
  const window = useWindowDimensions();
  const width = Math.min(window.width, 480);
  const height = Math.round(Math.min(width * 0.5, window.height * 0.24));
  // Two device pixels a point are enough for a moving picture and halve the work on a 3x screen.
  const scale = Math.min(1, 2 / PixelRatio.get());

  const name = useSharedValue(0);
  const at = useSharedValue(0);
  const domain = useSharedValue(0);
  const collar = useSharedValue(0);
  const loaded = useSharedValue(0);
  const yaw = useSharedValue(reduce ? STILL_YAW : -1.05);
  const lift = useSharedValue(0);
  const sheen = useSharedValue(0);
  const bad = useSharedValue(0);

  const count = Math.min(digits ?? 0, PLATES);

  useEffect(() => {
    const quick = { duration: reduce ? 120 : 260, easing: SMOOTH };
    name.value = withTiming(email.name, quick);
    at.value = withTiming(email.at, quick);
    domain.value = withTiming(email.domain, quick);
  }, [email.name, email.at, email.domain, reduce, name, at, domain]);
  useEffect(() => {
    collar.value = withTiming(valid ? 1 : 0, { duration: 250, easing: OUT });
  }, [valid, collar]);
  useEffect(() => {
    // A pasted code runs through the plates one after the other.
    const steps = Math.abs(count - loaded.value);
    loaded.value = withTiming(count, {
      duration: reduce ? 120 : Math.min(420 + 110 * steps, 1100),
      easing: steps > 1 ? Easing.linear : OUT,
    });
  }, [count, loaded, reduce]);
  useEffect(() => {
    // The camera: a three-quarter view from the left for the e-mail, from the right for the code, leaning to each new plate.
    const lean = count === 0 || count === PLATES ? 0 : count % 2 === 1 ? 0.12 : -0.12;
    const target = digits === null ? -0.5 : done ? 0.12 : 0.5 + lean;
    yaw.value = reduce ? STILL_YAW : withTiming(target, { duration: count > 0 ? 500 : 1100, easing: OUT });
  }, [digits, count, done, reduce, yaw]);
  useEffect(() => {
    if (!busy || reduce) return;
    // Four passes, under the five seconds after which moving content would need its own stop control (WCAG 2.2.2).
    sheen.value = withRepeat(withTiming(1, { duration: 1200, easing: Easing.linear }), 4);
    return () => {
      cancelAnimation(sheen);
      sheen.value = 0;
    };
  }, [busy, reduce, sheen]);
  useEffect(() => {
    bad.value = withTiming(refused ? 1 : 0, { duration: 250, easing: SMOOTH });
    if (refused && !reduce)
      lift.value = withSequence(withTiming(-0.12, { duration: 110 }), withTiming(0, { duration: 260, easing: OUT }));
    if (done && !reduce) lift.value = withTiming(1, { duration: LIFT_MS, easing: OUT });
  }, [refused, done, reduce, bad, lift]);

  const fixed = {
    size: [width * scale, height * scale],
    pixel: 1 / PixelRatio.get(),
    travel: reduce ? 0 : 1,
    dark: theme.scheme === 'dark' ? 1 : 0,
    brand: linear(theme.colors.brand),
    accent: linear(theme.colors.accent),
    fresh: linear(theme.colors.fresh),
    error: linear(theme.colors.error),
  };
  const uniforms = useDerivedValue(() => ({
    ...fixed,
    yaw: yaw.value,
    lift: lift.value,
    grip: [name.value, at.value, domain.value],
    collar: collar.value,
    // The digits load both sides in turn, from the inside out.
    left: [settle(loaded.value, 0), settle(loaded.value, 2), settle(loaded.value, 4)],
    right: [settle(loaded.value, 1), settle(loaded.value, 3), settle(loaded.value, 5)],
    sheen: sheen.value,
    bad: bad.value,
  }));

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width, height, alignSelf: 'center', marginHorizontal: -theme.spacing.space6 }}
    >
      <Canvas
        style={{
          width: width * scale,
          height: height * scale,
          transform: [{ scale: 1 / scale }],
          transformOrigin: 'top left',
        }}
      >
        <Fill>{BARBELL ? <Shader source={BARBELL} uniforms={uniforms} /> : null}</Fill>
      </Canvas>
    </View>
  );
}
