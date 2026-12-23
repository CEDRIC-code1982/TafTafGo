/** A value to reach at a given time: [milliseconds since the clock started, value]. */
export type Keyframe = readonly [timeMs: number, value: number];

type EasingCurve = (progress: number) => number;

/**
 * The value of a track at a given time, as a CSS animation computes it: the easing applies to
 * each step between two keyframes, and the first and last values hold outside of the track.
 *
 * Every part of a scene samples its own tracks from one shared clock, so that they stay in step
 * whatever the load of the device. Runs on the UI thread, inside an animated style.
 */
export const sampleKeyframes = (
  timeMs: number,
  keyframes: readonly Keyframe[],
  easing: EasingCurve,
): number => {
  'worklet';
  let previous: Keyframe | undefined;
  for (const keyframe of keyframes) {
    if (timeMs < keyframe[0]) {
      if (previous === undefined) {
        return keyframe[1];
      }
      const progress = (timeMs - previous[0]) / (keyframe[0] - previous[0]);

      return previous[1] + (keyframe[1] - previous[1]) * easing(progress);
    }
    previous = keyframe;
  }

  return previous?.[1] ?? 0;
};
