import { sampleKeyframes, type Keyframe } from '@/core/motion';

const linear = (progress: number) => progress;
const square = (progress: number) => progress * progress;

const TRACK: readonly Keyframe[] = [
  [100, 0],
  [200, 10],
  [400, -10],
];

const { isWorkletFunction } = jest.requireActual('react-native-worklets/src/workletFunction');

describe('sampleKeyframes', () => {
  // Every animated style calls it on the UI thread, which can only call worklets: without the
  // directive the app would crash at launch, and nothing else here would tell.
  it('is a worklet', () => {
    expect(isWorkletFunction(sampleKeyframes)).toBe(true);
    expect(isWorkletFunction(linear)).toBe(false);
  });

  it('holds the first value before the track', () => {
    expect(sampleKeyframes(-50, TRACK, linear)).toBe(0);
    expect(sampleKeyframes(100, TRACK, linear)).toBe(0);
  });

  it('holds the last value after the track', () => {
    expect(sampleKeyframes(400, TRACK, linear)).toBe(-10);
    expect(sampleKeyframes(9999, TRACK, linear)).toBe(-10);
  });

  it('reaches each keyframe at its time', () => {
    expect(sampleKeyframes(200, TRACK, square)).toBe(10);
  });

  it('interpolates between the two keyframes around the time', () => {
    expect(sampleKeyframes(150, TRACK, linear)).toBe(5);
    expect(sampleKeyframes(300, TRACK, linear)).toBe(0);
  });

  it('applies the easing to each step, as CSS does, and not to the whole track', () => {
    expect(sampleKeyframes(150, TRACK, square)).toBe(2.5);
    expect(sampleKeyframes(300, TRACK, square)).toBe(5);
  });

  it('is 0 without any keyframe', () => {
    expect(sampleKeyframes(100, [], linear)).toBe(0);
  });
});
