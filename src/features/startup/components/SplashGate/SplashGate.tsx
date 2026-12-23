import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { SplashScene } from './components/SplashScene';
import { useSplashSequence } from './hooks/useSplashSequence';
import { styles } from './styles';
import { LaunchRevealContext } from '../../../../components/LaunchReveal';

const SCOPE = 'splash';

interface SplashGateProps {
  /** The first screen is mounted behind the splash, which can open on it. */
  isAppReady: boolean;
  children: ReactNode;
  /** The splash has already played since the process started: show the app at once. */
  hasPlayed?: boolean;
  /** The animated splash is on screen: the native one, identical, can go. */
  onSplashShown: () => void;
  /** The splash is gone. Whoever outlives this component remembers it in `hasPlayed`. */
  onSplashOver?: () => void;
}

/**
 * Plays the animated splash over the app while it starts, once per cold start: the app coming
 * back from the background keeps this component mounted, and never replays it. Android may also
 * mount it again while the process lives, when it recreates the activity: `hasPlayed` covers
 * that. The app is mounted underneath from the first frame, so that it loads while the scene
 * plays.
 */
export const SplashGate = (props: SplashGateProps) => {
  const sequence = useSplashSequence(props.isAppReady, props.hasPlayed === true);
  const hasStartedRef = useRef(false);
  const { isOver, splashOpacity } = sequence;
  const { onSplashOver } = props;
  const fadingStyle = useAnimatedStyle(() => ({ opacity: splashOpacity.get() }));

  useEffect(() => {
    if (isOver) {
      onSplashOver?.();
    }
  }, [isOver, onSplashOver]);

  // Rotating a tablet lays the splash out again: only the first layout starts it. The native
  // splash goes on the next frame, once the picture that replaces it is drawn.
  const handleLayout = () => {
    if (hasStartedRef.current) {
      return;
    }
    hasStartedRef.current = true;
    requestAnimationFrame(() => {
      props.onSplashShown();
      sequence.start();
    });
  };

  return (
    <LaunchRevealContext.Provider value={sequence.revealClock}>
      <View style={styles.mainContainer}>
        {props.children}
        {!isOver && (
          <Animated.View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            // The disc covers the background: fade them as one picture, on Android too.
            needsOffscreenAlphaCompositing
            onLayout={handleLayout}
            pointerEvents={sequence.isOpening ? 'none' : 'auto'}
            style={[StyleSheet.absoluteFill, fadingStyle]}
            testID={`${SCOPE}.screen`}
          >
            <SplashScene clock={sequence.sceneClock} />
          </Animated.View>
        )}
      </View>
    </LaunchRevealContext.Provider>
  );
};
