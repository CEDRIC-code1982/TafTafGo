import { act, renderHook } from '@testing-library/react-native';
import { err, ok } from 'neverthrow';

import { aLocalDate, createAccountStateWrapper } from '../../utils/fakeServices';
import { useTappedNotification } from '@/state';
import {
  DomainErrorCode,
  NotificationScreen,
  toGroupId,
  type NotificationTarget,
} from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const DAY: NotificationTarget = {
  screen: NotificationScreen.DAY,
  groupId: GROUP_ID,
  date: aLocalDate('2026-12-18'),
};
const BALANCES: NotificationTarget = { screen: NotificationScreen.BALANCES, groupId: GROUP_ID };

describe('useTappedNotification', () => {
  it('keeps the last notification tapped until it is handled', async () => {
    const { notificationService, wrapper } = createAccountStateWrapper();
    const { result } = await renderHook(() => useTappedNotification(), { wrapper });
    const onTap = notificationService.watchTaps.mock.calls[0]?.[0];
    expect(result.current.target).toBeNull();

    await act(async () => {
      onTap?.(DAY);
      onTap?.(BALANCES);
    });
    expect(result.current.target).toEqual(BALANCES);

    await act(async () => result.current.onHandled());
    expect(result.current.target).toBeNull();
  });

  it('stops watching the taps once unmounted', async () => {
    const stopWatching = jest.fn();
    const { notificationService, wrapper } = createAccountStateWrapper();
    notificationService.watchTaps.mockReturnValue(ok(stopWatching));

    const { unmount } = await renderHook(() => useTappedNotification(), { wrapper });
    await unmount();

    expect(notificationService.watchTaps).toHaveBeenCalledTimes(1);
    expect(stopWatching).toHaveBeenCalledTimes(1);
  });

  it('leaves the app without a target when the phone does not give its taps', async () => {
    const { notificationService, wrapper } = createAccountStateWrapper();
    notificationService.watchTaps.mockReturnValue(err({ code: DomainErrorCode.UNEXPECTED }));

    const { result } = await renderHook(() => useTappedNotification(), { wrapper });

    expect(result.current.target).toBeNull();
  });
});
