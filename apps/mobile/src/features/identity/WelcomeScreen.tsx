// The signed-out welcome screen (Task 1076). The intro ends on the logo in the middle of the screen; here the same logo
// goes from that place to the top, the barbell loads its coloured plates, and the way in rises. One button: a new address
// gets its account in the same e-mail-code form, so there is no separate sign-up page to open. Without the intro (Reduce
// Motion) everything is in place from the first frame.
import { t } from '@reps/i18n';
import {
  AppText,
  OfflineBanner,
  Screen,
  TextButton,
  useReduceMotion,
  useScreenPadding,
  useTheme,
} from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useContext, useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useSafeAreaFrame } from 'react-native-safe-area-context';
import logo from '../../../assets/logo.png';
import { useOnline } from '../../platform/network.ts';
import { IntroContext } from '../intro-state.ts';
import { PRIVACY_HREF } from '../routes.ts';
import { GlowButton } from './GlowButton.tsx';
import { SignInScene } from './SignInScene.tsx';

const LOGO_WIDTH = 168;
const LOGO_HEIGHT = Math.round((LOGO_WIDTH * 317) / 860);
// The logo in the last frame of assets/intro.mp4 (720 by 1280, shown whole): its width and its middle, as parts of the clip.
const CLIP_RATIO = 1280 / 720;
const CLIP_LOGO_WIDTH = 0.577;
const CLIP_LOGO_MIDDLE = 0.491;

const ALL = { name: 1, at: 1, domain: 1 };
const NONE = { name: 0, at: 0, domain: 0 };
/** When each part starts, in milliseconds after the intro has gone. */
const AT = { barbell: 350, plates: 800, glint: 1900 };

const OUT = Easing.bezier(0.05, 0.7, 0.1, 1);

export function WelcomeScreen() {
  const router = useRouter();
  const online = useOnline();
  const theme = useTheme();
  const intro = useContext(IntroContext);
  const reduced = useReduceMotion();
  const still = reduced || intro === 'none';
  // The whole screen, as the intro's view has it.
  const frame = useSafeAreaFrame();
  const top = useScreenPadding().paddingTop;

  // Only a screen that was under the intro takes the logo over from it; after a sign-out it is at the top already.
  const [fromIntro] = useState(intro === 'playing');
  const [logoUp] = useState(() => new Animated.Value(fromIntro ? 0 : 1));
  const [body] = useState(() => new Animated.Value(still ? 1 : 0));
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (still) {
      logoUp.setValue(1);
      body.setValue(1);
      return;
    }
    if (intro === 'playing') return;
    const moves = Animated.parallel([
      Animated.timing(logoUp, { toValue: 1, duration: 800, easing: OUT, useNativeDriver: true }),
      Animated.timing(body, { toValue: 1, duration: 1100, delay: 250, easing: Easing.linear, useNativeDriver: true }),
    ]);
    moves.start();
    const timers = [AT.barbell, AT.plates, AT.glint].map((after, index) => setTimeout(() => setStep(index + 1), after));
    return () => {
      moves.stop();
      timers.forEach(clearTimeout);
    };
  }, [intro, still, logoUp, body]);

  const clipWidth = Math.min(frame.width, frame.height / CLIP_RATIO);
  const clipTop = (frame.height - clipWidth * CLIP_RATIO) / 2;
  const introMiddle = clipTop + clipWidth * CLIP_RATIO * CLIP_LOGO_MIDDLE;
  const range = (from: number, to: number) => logoUp.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  /** One part of the page coming up, between two moments of the shared clock. */
  const rise = (from: number, to: number) => ({
    opacity: body.interpolate({ inputRange: [from, to], outputRange: [0, 1], extrapolate: 'clamp' }),
    transform: [
      {
        translateY: body.interpolate({
          inputRange: [from, to],
          outputRange: [28, 0],
          easing: Easing.out(Easing.cubic),
          extrapolate: 'clamp',
        }),
      },
    ],
  });

  return (
    <Screen scroll>
      <Animated.Image
        source={logo}
        accessible
        accessibilityRole="header"
        accessibilityLabel={t('shell.wordmark')}
        resizeMode="contain"
        tintColor={theme.colors.ink}
        style={{
          width: LOGO_WIDTH,
          height: LOGO_HEIGHT,
          alignSelf: 'center',
          marginTop: theme.spacing.space4,
          zIndex: 1,
          transform: [
            { translateY: range(introMiddle - (top + theme.spacing.space4 + LOGO_HEIGHT / 2), 0) },
            { scale: range((clipWidth * CLIP_LOGO_WIDTH) / LOGO_WIDTH, 1) },
          ],
        }}
      />
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <View style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.space6 }}>
        <Animated.View style={rise(0, 0.45)}>
          <SignInScene
            email={still || step >= 1 ? ALL : NONE}
            valid={still || step >= 1}
            digits={still || step >= 2 ? 6 : null}
          />
        </Animated.View>
        <Animated.View style={rise(0.3, 0.75)}>
          <AppText size={18} align="center">
            {t('auth.product')}
          </AppText>
        </Animated.View>
      </View>
      <Animated.View style={rise(0.5, 1)}>
        <GlowButton label={t('nav.signIn')} glint={step >= 3} still={still} onPress={() => router.push('/sign-in')} />
      </Animated.View>
      <Animated.View style={[{ flexDirection: 'row', justifyContent: 'center' }, rise(0.5, 1)]}>
        <TextButton label={t('legal.privacyLink')} onPress={() => router.push(PRIVACY_HREF)} />
      </Animated.View>
    </Screen>
  );
}
