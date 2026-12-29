import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { useEnableNotificationsViewModel } from '@/features/notification/screens/EnableNotificationsScreen/hooks/useEnableNotificationsViewModel';
import { FR } from '@/locales';
import { NotificationAudience } from '@/types/notificationAudience';
import { DomainErrorCode, NotificationErrorCode, NotificationStatus } from '@taftafgo/domain/types';

const renderViewModel = async (audience: NotificationAudience = NotificationAudience.PASSENGER) => {
  const state = createAccountStateWrapper();
  const onDone = jest.fn();
  const { result } = await renderHook(() => useEnableNotificationsViewModel({ audience, onDone }), {
    wrapper: state.wrapper,
  });

  return { ...state, onDone, result };
};

describe('useEnableNotificationsViewModel', () => {
  it('speaks to a passenger or to a driver', async () => {
    const passenger = await renderViewModel(NotificationAudience.PASSENGER);
    const driver = await renderViewModel(NotificationAudience.DRIVER);

    expect(passenger.result.current.text).toBe(FR.notifications.invitePassenger);
    expect(driver.result.current.text).toBe(FR.notifications.inviteDriver);
  });

  it('counts as shown at once, without asking the phone anything', async () => {
    const { notificationService, onDone } = await renderViewModel();

    expect(notificationService.postponeInvitation).toHaveBeenCalledTimes(1);
    expect(notificationService.enable).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it.each([NotificationStatus.ENABLED, NotificationStatus.BLOCKED])(
    'is done once the user has answered the phone: %s',
    async (status) => {
      const { notificationService, onDone, result } = await renderViewModel();
      notificationService.enable.mockReturnValue(okAsync(status));

      await act(async () => result.current.onEnable());

      await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
      expect(result.current.error).toBeNull();
    },
  );

  it('is done when only the server does not know the phone yet', async () => {
    const { notificationService, onDone, result } = await renderViewModel();
    notificationService.enable.mockReturnValue(
      errAsync({
        code: NotificationErrorCode.PHONE_NOT_REGISTERED,
        reason: DomainErrorCode.OFFLINE,
      }),
    );

    await act(async () => result.current.onEnable());

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(result.current.error).toBeNull();
  });

  it('stays open and says so when the phone could not ask', async () => {
    const { notificationService, onDone, result } = await renderViewModel();
    notificationService.enable.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    await act(async () => result.current.onEnable());

    await waitFor(() => expect(result.current.error).toBe(FR.notifications.enableFailed));
    expect(onDone).not.toHaveBeenCalled();
  });
});
