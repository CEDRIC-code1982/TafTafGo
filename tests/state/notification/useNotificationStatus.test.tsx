import { focusManager } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useNotificationStatus } from '@/state';
import { DomainErrorCode, NotificationStatus } from '@taftafgo/domain/types';

describe('useNotificationStatus', () => {
  afterEach(() => focusManager.setFocused(undefined));

  it('reads what the phone allows, again each time the app comes back', async () => {
    const { notificationService, wrapper } = createAccountStateWrapper();
    notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.BLOCKED));
    const { result } = await renderHook(() => useNotificationStatus(), { wrapper });
    await waitFor(() => expect(result.current.data).toBe(NotificationStatus.BLOCKED));

    notificationService.getStatus.mockReturnValue(okAsync(NotificationStatus.ENABLED));
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });

    await waitFor(() => expect(result.current.data).toBe(NotificationStatus.ENABLED));
  });

  it('gives the error of the phone', async () => {
    const { notificationService, wrapper } = createAccountStateWrapper();
    notificationService.getStatus.mockReturnValue(errAsync({ code: DomainErrorCode.UNEXPECTED }));

    const { result } = await renderHook(() => useNotificationStatus(), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.UNEXPECTED }));
  });
});
