import { useEffect } from 'react';

import { FR } from '../../../../../locales';
import { useEnableNotifications, useNotificationInvitation } from '../../../../../state';
import { NotificationAudience } from '../../../../../types/notificationAudience';
import type { EnableNotificationsViewModel } from '../types';
import { NotificationErrorCode, type NotificationError } from '@taftafgo/domain/types';

const INVITATION_TEXTS: Record<NotificationAudience, string> = {
  [NotificationAudience.PASSENGER]: FR.notifications.invitePassenger,
  [NotificationAudience.DRIVER]: FR.notifications.inviteDriver,
};

/**
 * Whether the user has nothing left to do: the permission is granted and only the server does not
 * know the phone yet, which the app sees to by itself at its next opening.
 */
const isGranted = (error: NotificationError): boolean =>
  error.code === NotificationErrorCode.PHONE_NOT_REGISTERED;

interface EnableNotificationsViewModelParams {
  audience: NotificationAudience;
  /** The user has answered the dialog of the phone, whatever the answer. */
  onDone: () => void;
}

/** Logic of the invitation: it shows once per phone, and asks for the permission on demand. */
export const useEnableNotificationsViewModel = (
  params: EnableNotificationsViewModelParams,
): EnableNotificationsViewModel => {
  const { onShown } = useNotificationInvitation();
  const enableNotifications = useEnableNotifications();
  const error = enableNotifications.error;

  // As soon as it shows rather than on « Plus tard »: a swipe or the back button is an answer too.
  useEffect(() => {
    onShown();
  }, [onShown]);

  const handleEnable = () => {
    enableNotifications.mutate(undefined, {
      // A refusal ends here as well: « Mon compte » says how to change one's mind.
      onSuccess: () => params.onDone(),
      onError: (failure) => {
        if (isGranted(failure)) {
          params.onDone();
        }
      },
    });
  };

  return {
    text: INVITATION_TEXTS[params.audience],
    isEnabling: enableNotifications.isPending,
    error: error === null || isGranted(error) ? null : FR.notifications.enableFailed,
    onEnable: handleEnable,
  };
};
