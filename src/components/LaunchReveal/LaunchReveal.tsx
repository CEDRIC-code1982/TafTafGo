import { useContext, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle } from 'react-native-reanimated';

import { LaunchRevealContext } from './LaunchRevealContext';
import { sampleKeyframes, type Keyframe } from '../../core/motion';

interface LaunchRevealProps {
  /** Place in the cascade, from the top of the screen: 0 for the header, then 1, then 2. */
  order: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

// design/screens/SplashB.html, « .u1 » to « .u3 »: each block rises once the splash has started
// to fade, 80 ms after the one above it.
const RISE_START_MS = 96;
const RISE_DURATION_MS = 288;
const RISE_STAGGER_MS = 80;
const RISE_DISTANCE = 24;
const LAST_ORDER = 2;
const RISE_EASING = Easing.bezierFn(0.2, 0.8, 0.2, 1);
const HIDDEN_TO_SHOWN: readonly Keyframe[] = [
  [RISE_START_MS, 0],
  [RISE_START_MS + RISE_DURATION_MS, 1],
];

/** Time the whole cascade takes: past it, every block is in place. */
export const LAUNCH_REVEAL_DURATION_MS =
  RISE_START_MS + RISE_DURATION_MS + LAST_ORDER * RISE_STAGGER_MS;

/**
 * A block of a first screen, that rises into place when the splash opens on it. It replaces the
 * View that would hold the block. Once the launch is over it stays still: a screen shown again
 * later never replays the cascade.
 */
export const LaunchReveal = (props: LaunchRevealProps) => {
  const clock = useContext(LaunchRevealContext);
  const delayMs = Math.min(props.order, LAST_ORDER) * RISE_STAGGER_MS;

  const animatedStyle = useAnimatedStyle(() => {
    if (clock === null) {
      return { opacity: 1, transform: [{ translateY: 0 }] };
    }
    const progress = sampleKeyframes(clock.get() - delayMs, HIDDEN_TO_SHOWN, RISE_EASING);

    return { opacity: progress, transform: [{ translateY: (1 - progress) * RISE_DISTANCE }] };
  }, [clock, delayMs]);

  return <Animated.View style={[props.style, animatedStyle]}>{props.children}</Animated.View>;
};
