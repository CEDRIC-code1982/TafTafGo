import { render, screen } from '@testing-library/react-native';
import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import appConfig from '../../../../../../../app.json';
import { SplashScene } from '@/features/startup/components/SplashGate/components/SplashScene';
import { MARK_SIZE } from '@/features/startup/components/SplashGate/components/SplashScene/styles';
import { SCENE_DURATION_MS } from '@/features/startup/components/SplashGate/components/SplashScene/timeline';

type TestNode = ReturnType<typeof screen.getByTestId>;

interface NativeSplashConfig {
  imageWidth: number;
  backgroundColor: string;
}

/** The clock of the scene, stopped at a given time. */
const aClockAt = (timeMs: number) => ({ get: () => timeMs }) as SharedValue<number>;

const styleOf = (node: TestNode) =>
  StyleSheet.flatten<ViewStyle & TextStyle>(node.props.style) ?? {};

const childrenOf = (node: TestNode | undefined): TestNode[] =>
  (node?.children ?? []).filter((child): child is TestNode => typeof child !== 'string');

/** The parts of the scene at a given time, from the back to the front. */
const renderSceneAt = async (timeMs: number) => {
  await render(<SplashScene clock={aClockAt(timeMs)} />);
  const scene = screen.getByTestId('splash.scene');
  const [disc, mark] = childrenOf(scene);
  const parts = childrenOf(mark);

  return {
    scene: styleOf(scene),
    disc: disc === undefined ? {} : styleOf(disc),
    mark: mark === undefined ? {} : styleOf(mark),
    speedLines: parts.slice(0, 2).map(styleOf),
    dashes: parts.slice(2, 5).map(styleOf),
    arrows: parts.slice(5, 6).map(styleOf),
    beats: childrenOf(parts[6]).map(styleOf),
  };
};

const getNativeSplashConfig = (): NativeSplashConfig => {
  for (const plugin of appConfig.expo.plugins) {
    if (Array.isArray(plugin) && plugin[0] === 'expo-splash-screen') {
      return plugin[1] as NativeSplashConfig;
    }
  }

  throw new Error('expo-splash-screen is not configured in app.json');
};

const AT_REST = [{ translateX: 0 }, { translateY: 0 }, { scaleX: 1 }, { scaleY: 1 }];

describe('SplashScene', () => {
  it('has the size and the background of the native splash', async () => {
    const native = getNativeSplashConfig();
    const { scene, mark } = await renderSceneAt(0);

    expect(MARK_SIZE).toBe(native.imageWidth);
    expect(mark).toEqual({ width: native.imageWidth, height: native.imageWidth });
    expect(scene.backgroundColor).toBe(native.backgroundColor);
    expect(scene).toMatchObject({ alignItems: 'center', justifyContent: 'center' });
  });

  it.each([0, 200])('shows the still mark alone at %i ms, as the native splash', async (time) => {
    const { disc, speedLines, dashes, arrows, beats } = await renderSceneAt(time);

    expect(dashes.map((dash) => [dash.left, dash.top, dash.width, dash.height])).toEqual([
      [28, 92, 24, 16],
      [64, 92, 24, 16],
      [100, 92, 24, 16],
    ]);
    for (const dash of dashes) {
      expect(dash).toMatchObject({ opacity: 1, transform: AT_REST });
    }
    expect(arrows).toHaveLength(1);
    expect(arrows[0]).toMatchObject({ opacity: 1, transform: [{ translateX: 0 }, { scaleX: 1 }] });
    expect(disc.transform).toEqual([{ scale: 0 }]);
    expect(speedLines.map((line) => line.opacity)).toEqual([0, 0]);
    expect(beats.map((beat) => beat.opacity)).toEqual([0, 0, 0]);
  });

  // The times below are those of the design, written out: read from the code, they would follow
  // any mistake made there.
  it.each([
    [0, 416],
    [1, 566],
    [2, 716],
  ])('has dash %i at the top of its jump at %i ms', async (index, time) => {
    const { dashes } = await renderSceneAt(time);

    expect(dashes[index]?.transform).toEqual([
      { translateX: 0 },
      { translateY: -24 },
      { scaleX: 0.85 },
      { scaleY: 1.2 },
    ]);
  });

  it('bounces the dashes one after the other, not together', async () => {
    const { dashes } = await renderSceneAt(416);

    // The second one is still squashed on the ground, about to jump; the third has not moved.
    expect(dashes[1]?.transform).toContainEqual({ translateY: 0 });
    expect(dashes[2]?.transform).toEqual(AT_REST);
  });

  it('says the name at the pace of the dashes', async () => {
    const first = await renderSceneAt(416);
    const second = await renderSceneAt(566);
    const last = await renderSceneAt(746);

    expect(first.beats.map((beat) => beat.opacity === 1)).toEqual([true, false, false]);
    expect(second.beats.map((beat) => beat.opacity === 1)).toEqual([true, true, false]);
    expect(last.beats.map((beat) => beat.opacity)).toEqual([1, 1, 1]);
    expect(screen.getAllByText('Taf')).toHaveLength(2);
    expect(screen.getAllByText('Go')).toHaveLength(1);
  });

  it('grows the disc only once the arrow head has shot off', async () => {
    const before = await renderSceneAt(1056);
    const after = await renderSceneAt(1408);

    expect(before.disc.transform).toEqual([{ scale: 0 }]);
    expect(after.disc.transform).toEqual([{ scale: 1 }]);
  });

  it('steps the arrow head back, then shoots it off', async () => {
    const runUp = await renderSceneAt(896);
    const shot = await renderSceneAt(1056);

    expect(runUp.arrows[0]?.transform).toEqual([{ translateX: -14 }, { scaleX: 1 }]);
    expect(shot.arrows[0]?.transform).toEqual([{ translateX: 44 }, { scaleX: 1.15 }]);
  });

  it('ends on the disc alone, whatever part was still moving', async () => {
    const { disc, speedLines, dashes, arrows, beats } = await renderSceneAt(SCENE_DURATION_MS);

    expect(disc.transform).toEqual([{ scale: 1 }]);
    for (const part of [...speedLines, ...dashes, ...arrows, ...beats]) {
      expect(part.opacity).toBe(0);
    }
  });
});
