import { Easing } from 'react-native-reanimated';

import type { Keyframe } from '../../../../../../core/motion';

// The scene of design/screens/SplashB.html. Its CSS animations last 3.2 s, so that 1 % is 32 ms:
// the times below are the percentages of its @keyframes, converted. Lengths are in units of the
// 100 x 100 grid of the mark for the mark itself, in design pixels for the name.

/** Time the three dashes, then the three beats of the name, wait for the one before them. */
export const DASH_DELAYS_MS = [0, 150, 300] as const;
export const BEAT_DELAYS_MS = [0, 150, 330] as const;

/** The scene is over: the disc covers the screen and has held for a moment. */
export const SCENE_DURATION_MS = 1504;

// « tb »: each dash is squashed, jumps, lands, then slides away to the left.
export const DASH_TRACKS = {
  translateX: [
    [800, 0],
    [992, -16],
  ],
  translateY: [
    [288, 0],
    [416, -12],
    [544, 0],
  ],
  scaleX: [
    [200, 1],
    [288, 1.3],
    [416, 0.85],
    [544, 1.2],
    [608, 1],
  ],
  scaleY: [
    [200, 1],
    [288, 0.7],
    [416, 1.2],
    [544, 0.8],
    [608, 1],
  ],
  opacity: [
    [800, 1],
    [992, 0],
  ],
} satisfies Record<string, readonly Keyframe[]>;

// « tw »: each beat of the name pops up under its dash, then leaves upwards.
export const BEAT_TRACKS = {
  translateY: [
    [256, 14],
    [416, -3],
    [512, 0],
    [896, 0],
    [1024, -8],
  ],
  scale: [
    [256, 0.8],
    [416, 1.06],
    [512, 1],
  ],
  opacity: [
    [256, 0],
    [416, 1],
    [896, 1],
    [1024, 0],
  ],
} satisfies Record<string, readonly Keyframe[]>;

// « tch »: the arrow head steps back, then shoots off to the right.
export const ARROW_TRACKS = {
  translateX: [
    [768, 0],
    [896, -7],
    [1056, 22],
    [1184, 30],
  ],
  scaleX: [
    [896, 1],
    [1056, 1.15],
    [1184, 1],
  ],
  opacity: [
    [1056, 1],
    [1184, 0],
  ],
} satisfies Record<string, readonly Keyframe[]>;

// « tsp »: two speed lines stretch behind the arrow head.
export const SPEED_LINE_TRACKS = {
  translateX: [
    [992, 0],
    [1152, -10],
  ],
  scaleX: [
    [864, 0],
    [992, 1],
    [1152, 0.3],
  ],
  opacity: [
    [864, 0],
    [992, 1],
    [1152, 0],
  ],
} satisfies Record<string, readonly Keyframe[]>;

// « tc »: the disc bursts from the tip of the arrow head until it covers the screen.
export const DISC_TRACK: readonly Keyframe[] = [
  [1056, 0],
  [1408, 1],
];

/** CSS « ease-in-out », for everything that does not name another curve. */
export const EASE_IN_OUT = Easing.bezierFn(0.42, 0, 0.58, 1);
/** Goes below 0 then above 1: the run-up of the arrow head, and its overshoot. */
export const ARROW_EASING = Easing.bezierFn(0.5, -0.4, 0.3, 1.4);
export const DISC_EASING = Easing.bezierFn(0.7, 0, 0.3, 1);
