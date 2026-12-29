import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { NOT_PERSISTED_META } from '../persistence/queryPersister';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { NotificationPortError } from '@taftafgo/domain/types';

/** Key of the query that says whether the app may still offer the notifications by itself. */
export const NOTIFICATION_INVITATION_QUERY_KEY = ['notificationInvitation'] as const;

interface NotificationInvitation {
  /** The app may offer the notifications by itself. False until the phone has answered. */
  isDue: boolean;
  /**
   * The same answer read at the time of the call: a screen hears a moment later than the cache
   * that the invitation was shown, and would open it a second time in between.
   */
  isStillDue: () => boolean;
  /** The invitation was shown: it does not come back on this phone, whatever the answer. */
  onShown: () => void;
}

/** The invitation to turn the notifications on, which shows once per phone. */
export const useNotificationInvitation = (): NotificationInvitation => {
  const { notificationService } = useServices();
  const queryClient = useQueryClient();
  const invitation = useQuery<boolean, NotificationPortError>({
    queryKey: NOTIFICATION_INVITATION_QUERY_KEY,
    queryFn: () => toQueryPromise(notificationService.isInvitationDue()),
    networkMode: 'always',
    meta: NOT_PERSISTED_META,
  });

  const handleShown = useCallback(() => {
    // When the phone cannot remember it, the invitation at least stays away until the next
    // launch or the next reading.
    notificationService.postponeInvitation();
    // The screen that shows it has just asked the phone again: that answer is older than this.
    void queryClient.cancelQueries({ queryKey: NOTIFICATION_INVITATION_QUERY_KEY });
    queryClient.setQueryData(NOTIFICATION_INVITATION_QUERY_KEY, false);
  }, [notificationService, queryClient]);

  const isStillDue = useCallback(
    () => queryClient.getQueryData<boolean>(NOTIFICATION_INVITATION_QUERY_KEY) === true,
    [queryClient],
  );

  return { isDue: invitation.data === true, isStillDue, onShown: handleShown };
};
