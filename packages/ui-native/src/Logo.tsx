// The one logo of the phone app (Task 1077): the welcome screen, the top bar and the bar of a pushed screen draw it. When
// the app goes from a signed-out screen to the next one, the logo flies from its place there to its place on the new
// screen: `LogoFlight` draws it over the routes and hides the screens' own logos meanwhile. A covered flight also hides the
// change of screens behind the empty page background. With Reduce Motion, or without a `LogoFlight` above, nothing flies.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ComponentRef,
  type ReactNode,
} from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import logo from '../../tokens/art/logo.png';
import { useReduceMotion } from './a11y.ts';
import { Ambient } from './Ambient.tsx';
import { useTheme } from './theme.tsx';

/** The width in a bar. */
const BAR_WIDTH = 76;
const FLIGHT_MS = 650;
/** How long the cover takes to close; the app changes the screen after it. */
export const LOGO_COVER_MS = 220;
/** The flown logo stays in its place this long: the new screen still fades in under it. */
const HOLD_MS = 500;
/** A flight that finds no logo on the next screen ends after this long. */
const GIVE_UP_MS = 1500;
const OUT = Easing.bezier(0.2, 0, 0, 1);

/** The logo's height at a width: the picture is 860 by 317. */
export const logoHeight = (width: number) => Math.round((width * 317) / 860);

type LogoView = ComponentRef<typeof View>;

const FlightContext = createContext<{
  flying: boolean;
  /** A logo is on a screen, until the returned function runs. */
  add: (view: LogoView) => () => void;
  /** A logo has its place: one that came after the take-off is where the flight ends. */
  land: (view: LogoView) => void;
  takeOff: (covered?: boolean) => void;
}>({ flying: false, add: () => () => undefined, land: () => undefined, takeOff: () => undefined });

/**
 * Starts the flight from the logo on the screen; called right before the app goes to the next screen. `covered` is for a
 * change of screens that is not smooth by itself: the app waits `LOGO_COVER_MS` before it makes it.
 */
export function useLogoTakeOff(): (covered?: boolean) => void {
  return useContext(FlightContext).takeOff;
}

export type LogoProps = {
  /** Already translated name. */
  label: string;
  width?: number;
  accessibilityRole?: 'image' | 'header';
  /** A movement of the screen's own; the place the logo flies from and to does not follow it. */
  pictureStyle?: ComponentProps<typeof Animated.Image>['style'];
};

export function Logo({ label, width = BAR_WIDTH, accessibilityRole = 'image', pictureStyle }: LogoProps) {
  const theme = useTheme();
  const { flying, add, land } = useContext(FlightContext);
  const ref = useRef<LogoView>(null);
  useEffect(() => (ref.current ? add(ref.current) : undefined), [add]);
  const size = { width, height: logoHeight(width) };
  return (
    <View
      ref={ref}
      collapsable={false}
      accessible
      accessibilityRole={accessibilityRole}
      accessibilityLabel={label}
      onLayout={() => {
        if (ref.current) land(ref.current);
      }}
      style={[size, { opacity: flying ? 0 : 1 }]}
    >
      <Animated.Image source={logo} resizeMode="contain" tintColor={theme.colors.ink} style={[size, pictureStyle]} />
    </View>
  );
}

/** The logo of a bar: a little lower than the middle, so its letters, not the tail of the p, are level with the buttons. */
export function BarLogo({ label }: { label: string }) {
  return (
    <View style={{ paddingTop: 6 }}>
      <Logo label={label} />
    </View>
  );
}

export function LogoFlight({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const still = useReduceMotion();
  // The width the logo took off with; null while nothing flies.
  const [flight, setFlight] = useState<{ width: number; covered: boolean } | null>(null);
  const [at] = useState(() => ({
    x: new Animated.Value(0),
    y: new Animated.Value(0),
    scale: new Animated.Value(1),
    cover: new Animated.Value(0),
  }));
  const logos = useRef<LogoView[]>([]);
  const from = useRef<{ view: LogoView; width: number } | null>(null);
  const giveUp = useRef<ReturnType<typeof setTimeout>>(undefined);

  const end = useCallback(() => {
    clearTimeout(giveUp.current);
    from.current = null;
    setFlight(null);
  }, []);
  useEffect(() => () => clearTimeout(giveUp.current), []);

  const add = useCallback((view: LogoView) => {
    logos.current.push(view);
    return () => {
      logos.current = logos.current.filter((other) => other !== view);
    };
  }, []);

  const takeOff = useCallback(
    (covered = false) => {
      const view = logos.current.at(-1);
      if (still || !view) return;
      view.measure((_x, _y, wide, _high, left, top) => {
        if (!wide) return;
        at.x.setValue(left);
        at.y.setValue(top);
        at.scale.setValue(1);
        at.cover.setValue(0);
        from.current = { view, width: wide };
        setFlight({ width: wide, covered });
        if (covered) Animated.timing(at.cover, { toValue: 1, duration: LOGO_COVER_MS, useNativeDriver: true }).start();
        clearTimeout(giveUp.current);
        giveUp.current = setTimeout(end, GIVE_UP_MS);
      });
    },
    [still, at, end],
  );

  const land = useCallback(
    (view: LogoView) => {
      const start = from.current;
      if (!start || start.view === view) return;
      view.measure((_x, _y, wide, high, left, top) => {
        if (!wide) return;
        clearTimeout(giveUp.current);
        const to = (value: Animated.Value, toValue: number) =>
          Animated.timing(value, { toValue, duration: FLIGHT_MS, easing: OUT, useNativeDriver: true });
        // The picture keeps its first size and is scaled around its middle.
        Animated.sequence([
          Animated.parallel([
            to(at.x, left + (wide - start.width) / 2),
            to(at.y, top + (high - logoHeight(start.width)) / 2),
            to(at.scale, wide / start.width),
            Animated.timing(at.cover, { toValue: 0, duration: 400, delay: 150, useNativeDriver: true }),
          ]),
          Animated.delay(HOLD_MS),
        ]).start(({ finished }) => {
          // A later logo takes the flight over and stops this one.
          if (finished) end();
        });
      });
    },
    [at, end],
  );

  const flying = flight !== null;
  const value = useMemo(() => ({ flying, add, land, takeOff }), [flying, add, land, takeOff]);
  return (
    <FlightContext.Provider value={value}>
      {children}
      {flight === null ? null : (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={StyleSheet.absoluteFill}
        >
          {flight.covered ? (
            <Animated.View
              style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.surface100, opacity: at.cover }]}
            >
              <Ambient />
            </Animated.View>
          ) : null}
          <Animated.Image
            source={logo}
            resizeMode="contain"
            tintColor={theme.colors.ink}
            style={{
              width: flight.width,
              height: logoHeight(flight.width),
              transform: [{ translateX: at.x }, { translateY: at.y }, { scale: at.scale }],
            }}
          />
        </View>
      )}
    </FlightContext.Provider>
  );
}
