import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { NOT_PERSISTED_META } from '../persistence/queryPersister';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { NotificationPortError, NotificationStatus } from '@taftafgo/domain/types';

/** Key of the query of whether the notifications are on. */
export const NOTIFICATION_STATUS_QUERY_KEY = ['notificationStatus'] as const;

/**
 * Whether the notifications are on: allowed by the phone and accepted in the app. It is read again
 * each time the app comes back to the foreground, since the user may have changed it in the
 * settings of the phone; for the same reason it is not kept on the device, where it would soon be
 * wrong.
 */
export const useNotificationStatus = (): UseQueryResult<
  NotificationStatus,
  NotificationPortError
> => {
  const services = useServices();

  return useQuery<NotificationStatus, NotificationPortError>({
    queryKey: NOTIFICATION_STATUS_QUERY_KEY,
    queryFn: () => toQueryPromise(services.notificationService.getStatus()),
    networkMode: 'always',
    meta: NOT_PERSISTED_META,
  });
};
