import { focusManager } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useRefetchOnAppFocus } from '@/state/focus/useRefetchOnAppFocus';

describe('useRefetchOnAppFocus', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    focusManager.setFocused(undefined);
  });

  it('tells the queries when the app leaves and comes back to the foreground', async () => {
    const remove = jest.fn();
    const addEventListener = jest
      .spyOn(AppState, 'addEventListener')
      .mockReturnValue({ remove } as unknown as ReturnType<typeof AppState.addEventListener>);
    const setFocused = jest.spyOn(focusManager, 'setFocused');

    const { unmount } = await renderHook(() => useRefetchOnAppFocus());
    const listener = addEventListener.mock.calls[0]?.[1] as (status: AppStateStatus) => void;
    listener('background');
    listener('active');

    expect(setFocused).toHaveBeenNthCalledWith(1, false);
    expect(setFocused).toHaveBeenNthCalledWith(2, true);
    await unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
