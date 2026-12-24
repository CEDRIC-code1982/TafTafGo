import { act, renderHook } from '@testing-library/react-native';

import { useCurrentTime } from '@/hooks';

const START = new Date('2026-12-18T07:00:00Z').getTime();
const ONE_MINUTE = 60_000;

describe('useCurrentTime', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: START });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('gives the time of the device', async () => {
    const { result } = await renderHook(() => useCurrentTime());

    expect(result.current).toBe(START);
  });

  it('moves on every minute', async () => {
    const { result } = await renderHook(() => useCurrentTime());

    await act(() => jest.advanceTimersByTime(ONE_MINUTE));

    expect(result.current).toBe(START + ONE_MINUTE);
  });

  it('stops its timer with the screen', async () => {
    // React keeps timers of its own: only the one of the hook is followed.
    const startInterval = jest.spyOn(globalThis, 'setInterval');
    const stopInterval = jest.spyOn(globalThis, 'clearInterval');
    const { unmount } = await renderHook(() => useCurrentTime());
    const index = startInterval.mock.calls.findIndex((call) => call[1] === ONE_MINUTE);
    const interval: unknown = startInterval.mock.results[index]?.value;

    await unmount();

    expect(interval).toBeDefined();
    expect(stopInterval).toHaveBeenCalledWith(interval);
  });
});
