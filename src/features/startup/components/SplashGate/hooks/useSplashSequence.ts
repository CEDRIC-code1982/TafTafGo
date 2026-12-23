import { useCallback, useEffect, useState } from 'react';
import {
  Easing,
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { LAUNCH_REVEAL_DURATION_MS } from '../../../../../components/LaunchReveal';
import { SCENE_DURATION_MS } from '../components/SplashScene';

// design/screens/SplashB.html: « .lay », then « Réduire les animations ».
const FADE_DURATION_MS = 288;
const REDUCED_FADE_DURATION_MS = 250;

interface SplashSequence {
  /** Milliseconds since the scene started. */
  sceneClock: SharedValue<number>;
  /** Milliseconds since the splash started to open on the app. */
  revealClock: SharedValue<number>;
  splashOpacity: SharedValue<number>;
  /** The splash is opening: it no longer takes the touches. */
  isOpening: boolean;
  /** The splash is gone. */
  isOver: boolean;
  /** Plays the scene. Called once the splash is on screen. */
  start: () => void;
}

/**
 * Order of the launch: the scene plays once, its last picture holds until the app is ready, then
 * the splash fades while the first screen rises into place. With reduced motion, the first picture
 * holds until the app is ready, then fades: nothing moves. When the splash has already played, it
 * is over from the start and the first screen is in place.
 */
export const useSplashSequence = (isAppReady: boolean, hasPlayed: boolean): SplashSequence => {
  const isMotionReduced = useReducedMotion();
  const isRevealSkipped = isMotionReduced || hasPlayed;
  const sceneClock = useSharedValue(0);
  const revealClock = useSharedValue(isRevealSkipped ? LAUNCH_REVEAL_DURATION_MS : 0);
  const splashOpacity = useSharedValue(1);
  const [isSceneOver, setIsSceneOver] = useState(false);
  const [isOver, setIsOver] = useState(hasPlayed);
  const isOpening = isSceneOver && isAppReady;

  // Reduced motion is handled here, by choosing what plays: ReduceMotion.Never keeps Reanimated
  // from also skipping the fade that remains.
  useEffect(() => {
    if (!isOpening) {
      return;
    }
    const fade = {
      duration: isMotionReduced ? REDUCED_FADE_DURATION_MS : FADE_DURATION_MS,
      easing: isMotionReduced ? Easing.linear : Easing.bezier(0.42, 0, 1, 1),
      reduceMotion: ReduceMotion.Never,
    };
    splashOpacity.set(
      withTiming(0, fade, () => {
        'worklet';
        scheduleOnRN(setIsOver, true);
      }),
    );
    if (!isMotionReduced) {
      revealClock.set(
        withTiming(LAUNCH_REVEAL_DURATION_MS, {
          duration: LAUNCH_REVEAL_DURATION_MS,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        }),
      );
    }
  }, [isMotionReduced, isOpening, revealClock, splashOpacity]);

  const start = useCallback(() => {
    if (isMotionReduced) {
      setIsSceneOver(true);

      return;
    }
    sceneClock.set(
      withTiming(
        SCENE_DURATION_MS,
        {
          duration: SCENE_DURATION_MS,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        },
        () => {
          'worklet';
          scheduleOnRN(setIsSceneOver, true);
        },
      ),
    );
  }, [isMotionReduced, sceneClock]);

  return { sceneClock, revealClock, splashOpacity, isOpening, isOver, start };
};
