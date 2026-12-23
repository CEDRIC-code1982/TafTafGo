/**
 * Small stand-in for Reanimated, whose native part does not exist under Jest. Jest applies it to
 * every test, as the package comes from node_modules. It keeps what the app relies on:
 * - an animation reaches its value, then calls back, once its duration has passed (drive it with
 *   Jest's fake timers); it shows no value in between;
 * - an animated style is computed when its component renders, from the values of that moment;
 * - the easing curves are the real ones.
 */
import { useState } from 'react';
import { Text, View } from 'react-native';

interface FakeAnimation {
  isFakeAnimation: true;
  toValue: number;
  durationMs: number;
  onEnd?: (isFinished: boolean) => void;
}

export interface FakeSharedValue {
  get: () => number;
  set: (next: number | FakeAnimation) => void;
}

const { Easing: realEasing } = jest.requireActual('react-native-reanimated/src/Easing');

export const Easing = realEasing;

export const ReduceMotion = { System: 'system', Always: 'always', Never: 'never' } as const;

export const useReducedMotion = jest.fn(() => false);

export const makeFakeSharedValue = (initial: number): FakeSharedValue => {
  let current = initial;

  return {
    get: () => current,
    set: (next) => {
      if (typeof next === 'number') {
        current = next;

        return;
      }
      setTimeout(() => {
        current = next.toValue;
        next.onEnd?.(true);
      }, next.durationMs);
    },
  };
};

export const useSharedValue = (initial: number): FakeSharedValue => {
  const [value] = useState(() => makeFakeSharedValue(initial));

  return value;
};

export const useAnimatedStyle = <S>(compute: () => S): S => compute();

export const withTiming = jest.fn(
  (
    toValue: number,
    config: { duration: number },
    onEnd?: (isFinished: boolean) => void,
  ): FakeAnimation => ({ isFakeAnimation: true, toValue, durationMs: config.duration, onEnd }),
);

const Animated = { Text, View };

export default Animated;
