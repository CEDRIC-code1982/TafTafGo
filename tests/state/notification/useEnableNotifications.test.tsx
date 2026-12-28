import { onlineManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useEnableNotifications, useNotificationInvitation, useNotificationStatus } from '@/state';
import { DomainErrorCode, NotificationErrorCode, NotificationStatus } from '@taftafgo/domain/types';

/** A phone that can still show its permission dialog. */
const renderAskablePhone = async () => {
  const state = createAccountStateWrapper();
  state.notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.ASKABLE));
  state.notificationService.isInvitationDue.mockReturnValue(okAsync(true));
  const { result } = await renderHook(
    () => ({
      enable: useEnableNotifications(),
      invitation: useNotificationInvitation(),
      status: useNotificationStatus(),
    }),
    { wrapper: state.wrapper },
  );
  await waitFor(() => expect(result.current.status.data).toBe(NotificationStatus.ASKABLE));

  return { ...state, result };
};

describe('useEnableNotifications', () => {
  afterEach(() => onlineManager.setOnline(true));

  it('turns the notifications on, then reads the phone again', async () => {
    const { notificationService, result } = await renderAskablePhone();
    notificationService.enable.mockReturnValue(okAsync(NotificationStatus.ENABLED));
    notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.ENABLED));
    notificationService.isInvitationDue.mockReturnValue(okAsync(false));

    await act(() => result.current.enable.mutateAsync());

    await waitFor(() => expect(result.current.status.data).toBe(NotificationStatus.ENABLED));
    await waitFor(() => expect(result.current.invitation.isDue).toBe(false));
  });

  it('asks at once without a network, and says that the server does not know the phone', async () => {
    const { notificationService, result } = await renderAskablePhone();
    const error = {
      code: NotificationErrorCode.PHONE_NOT_REGISTERED,
      reason: DomainErrorCode.OFFLINE,
    };
    notificationService.enable.mockReturnValue(errAsync(error));
    notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.ENABLED));
    onlineManager.setOnline(false);

    await act(async () => result.current.enable.mutate());

    await waitFor(() => expect(result.current.enable.error).toEqual(error));
    await waitFor(() => expect(result.current.status.data).toBe(NotificationStatus.ENABLED));
  });
});
