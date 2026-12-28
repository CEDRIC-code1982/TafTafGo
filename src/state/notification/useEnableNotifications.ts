import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { NOTIFICATION_INVITATION_QUERY_KEY } from './useNotificationInvitation';
import { NOTIFICATION_STATUS_QUERY_KEY } from './useNotificationStatus';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { NotificationError, NotificationStatus } from '@taftafgo/domain/types';

/**
 * Asks for the permission, then makes this phone known to the server. A refusal is a status, not
 * an error. PHONE_NOT_REGISTERED is an error, but the permission is granted: the registration is
 * tried again by itself, see useNotificationRegistration.
 */
export const useEnableNotifications = (): UseMutationResult<
  NotificationStatus,
  NotificationError,
  void
> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<NotificationStatus, NotificationError, void>({
    mutationFn: () => toQueryPromise(services.notificationService.enable()),
    // The permission dialog needs no network, and must not show long after the tap.
    networkMode: 'always',
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: NOTIFICATION_STATUS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: NOTIFICATION_INVITATION_QUERY_KEY }),
      ]);
    },
  });
};
