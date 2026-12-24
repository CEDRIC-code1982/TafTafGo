import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import {
  LAUNCH_REVEAL_DURATION_MS,
  LaunchReveal,
  LaunchRevealContext,
} from '@/components/LaunchReveal';

/** The clock of the reveal, stopped at a given time. */
const aClockAt = (timeMs: number) => ({ get: () => timeMs }) as SharedValue<number>;

const renderBlock = async (order: number, clock: SharedValue<number> | null) => {
  await render(
    <LaunchRevealContext.Provider value={clock}>
      <LaunchReveal order={order} style={{ flex: 1 }}>
        <Text testID="content">Bonjour</Text>
      </LaunchReveal>
    </LaunchRevealContext.Provider>,
  );
  const block = screen.getByTestId('content', { includeHiddenElements: true }).parent;

  return StyleSheet.flatten<ViewStyle>(block?.props.style) ?? {};
};

describe('LaunchReveal', () => {
  it('shows its content at once outside of the launch', async () => {
    const style = await renderBlock(1, null);

    expect(style).toEqual({ flex: 1, opacity: 1, transform: [{ translateY: 0 }] });
  });

  it('hides its content, 24 points lower, until the splash opens', async () => {
    const style = await renderBlock(0, aClockAt(0));

    expect(style.opacity).toBe(0);
    expect(style.transform).toEqual([{ translateY: 24 }]);
  });

  it('starts each block 80 ms after the one above it', async () => {
    const first = await renderBlock(0, aClockAt(150));
    const second = await renderBlock(1, aClockAt(150));
    const secondLater = await renderBlock(1, aClockAt(230));

    expect(first.opacity).toBeGreaterThan(0);
    expect(second.opacity).toBe(0);
    expect(secondLater.opacity).toBeCloseTo(Number(first.opacity));
  });

  it.each([0, 1, 2, 7])('has block %i in place at the end of the reveal', async (order) => {
    const style = await renderBlock(order, aClockAt(LAUNCH_REVEAL_DURATION_MS));

    expect(style.opacity).toBe(1);
    expect(style.transform).toEqual([{ translateY: 0 }]);
  });
});
