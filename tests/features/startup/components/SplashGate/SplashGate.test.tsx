import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useReducedMotion, withTiming } from 'react-native-reanimated';

import { SplashGate } from '@/features/startup/components/SplashGate';

const SCENE_MS = 1504;
const FADE_MS = 288;
const REDUCED_FADE_MS = 250;
const A_FRAME_MS = 20;

const mockedUseReducedMotion = useReducedMotion as jest.Mock;
const mockedWithTiming = withTiming as unknown as jest.Mock;

const onSplashShown = jest.fn();

const renderGate = (isAppReady: boolean) => (
  <SplashGate isAppReady={isAppReady} onSplashShown={onSplashShown}>
    <Text testID="app">App</Text>
  </SplashGate>
);

// The splash is hidden from screen readers, hence from the default queries.
const querySplash = () => screen.queryByTestId('splash.screen', { includeHiddenElements: true });

const layOutSplash = async () => {
  await fireEvent(screen.getByTestId('splash.screen', { includeHiddenElements: true }), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } },
  });
};

const advance = async (durationMs: number) => {
  await act(async () => {
    jest.advanceTimersByTime(durationMs);
  });
};

describe('SplashGate', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockedUseReducedMotion.mockReturnValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('mounts the app under the splash from the first frame', async () => {
    await render(renderGate(false));

    expect(screen.getByTestId('app')).toBeTruthy();
    expect(querySplash()).not.toBeNull();
  });

  it('lets the native splash go only once the animated one is laid out', async () => {
    await render(renderGate(true));
    await advance(SCENE_MS);

    expect(onSplashShown).not.toHaveBeenCalled();

    await layOutSplash();
    await advance(A_FRAME_MS);

    expect(onSplashShown).toHaveBeenCalledTimes(1);
  });

  it('plays the whole scene before it opens on an app already ready', async () => {
    await render(renderGate(true));
    await layOutSplash();
    await advance(SCENE_MS - A_FRAME_MS);

    expect(querySplash()?.props.pointerEvents).toBe('auto');

    await advance(A_FRAME_MS * 2);

    expect(querySplash()?.props.pointerEvents).toBe('none');

    await advance(FADE_MS);

    expect(querySplash()).toBeNull();
    expect(screen.getByTestId('app')).toBeTruthy();
  });

  it('holds its last picture until the app is ready', async () => {
    await render(renderGate(false));
    await layOutSplash();
    await advance(SCENE_MS * 5);

    expect(querySplash()?.props.pointerEvents).toBe('auto');

    await screen.rerender(renderGate(true));
    await advance(FADE_MS);

    expect(querySplash()).toBeNull();
  });

  it('plays once, even when the screen is laid out again', async () => {
    await render(renderGate(false));
    await layOutSplash();
    await advance(A_FRAME_MS);
    await layOutSplash();
    await advance(A_FRAME_MS);

    expect(onSplashShown).toHaveBeenCalledTimes(1);
    expect(mockedWithTiming).toHaveBeenCalledTimes(1);
  });

  it('never comes back once it is over', async () => {
    await render(renderGate(true));
    await layOutSplash();
    await advance(SCENE_MS + A_FRAME_MS);
    await advance(FADE_MS);
    await screen.rerender(renderGate(false));
    await screen.rerender(renderGate(true));
    await advance(SCENE_MS * 2);

    expect(querySplash()).toBeNull();
  });

  describe('with reduced motion', () => {
    beforeEach(() => {
      mockedUseReducedMotion.mockReturnValue(true);
    });

    it('only fades, in 250 ms', async () => {
      await render(renderGate(true));
      await layOutSplash();
      await advance(A_FRAME_MS);

      expect(mockedWithTiming).toHaveBeenCalledTimes(1);
      expect(mockedWithTiming.mock.calls[0][0]).toBe(0);
      expect(mockedWithTiming.mock.calls[0][1]).toMatchObject({
        duration: REDUCED_FADE_MS,
        reduceMotion: 'never',
      });

      await advance(REDUCED_FADE_MS);

      expect(querySplash()).toBeNull();
    });

    it('waits for the app on the still mark', async () => {
      await render(renderGate(false));
      await layOutSplash();
      await advance(SCENE_MS * 2);

      expect(mockedWithTiming).not.toHaveBeenCalled();
      expect(querySplash()).not.toBeNull();
    });
  });
});
