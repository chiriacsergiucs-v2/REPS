// The launch intro (Task 1072): the owner's clip, 2.5 s and a 0.2 s fade, over the app while it restores the session behind
// it. The splash stays until the first frame is drawn. The clip has no sound track, so music that plays goes on. It is
// decoration: screen readers go straight to the app. Its top and bottom edges fade to black, so `contain` shows no bars
// and keeps the line under the wordmark whole on tall phones.
import { useEventListener } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import { Animated, AppState, StyleSheet } from 'react-native';
import clip from '../../assets/intro.mp4';

const FADE_MS = 200;
/** The app opens after this long even if the player never starts or stalls. */
const GIVE_UP_MS = 4000;

const hideSplash = () => void SplashScreen.hideAsync();

export function Intro({ onDone }: { onDone: () => void }) {
  const [opacity] = useState(() => new Animated.Value(1));
  const player = useVideoPlayer(clip, (created) => {
    created.muted = true;
    created.play();
  });

  const leave = useCallback(() => {
    hideSplash();
    Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }).start(onDone);
  }, [opacity, onDone]);

  useEventListener(player, 'playToEnd', leave);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'error') leave();
  });
  useEffect(() => {
    const timer = setTimeout(leave, GIVE_UP_MS);
    // The player pauses in the background and does not go on by itself, so leaving the app ends the intro.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'background') leave();
    });
    return () => {
      clearTimeout(timer);
      appState.remove();
    };
  }, [leave]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { backgroundColor: '#000000', opacity }]}
    >
      {/* A texture view on Android: the default surface view ignores the fade. */}
      <VideoView
        player={player}
        style={{ flex: 1 }}
        contentFit="contain"
        nativeControls={false}
        surfaceType="textureView"
        onFirstFrameRender={hideSplash}
      />
    </Animated.View>
  );
}
