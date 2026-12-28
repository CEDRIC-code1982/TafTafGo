import { NotificationAction, type NotificationItem } from './types';
import { FR } from '../../../../locales';
import {
  NotificationErrorCode,
  NotificationStatus,
  type NotificationError,
} from '@taftafgo/domain/types';

const NOTIFICATION_ITEMS: Record<NotificationStatus, NotificationItem> = {
  [NotificationStatus.UNSUPPORTED]: { text: FR.notifications.statusUnsupported, action: null },
  [NotificationStatus.ENABLED]: { text: FR.notifications.statusEnabled, action: null },
  [NotificationStatus.ASKABLE]: {
    text: FR.notifications.statusOff,
    action: {
      kind: NotificationAction.ENABLE,
      label: FR.notifications.enable,
      accessibilityLabel: FR.notifications.enableLabel,
    },
  },
  [NotificationStatus.BLOCKED]: {
    text: FR.notifications.statusBlocked,
    action: {
      kind: NotificationAction.OPEN_SETTINGS,
      label: FR.notifications.openSettings,
      accessibilityLabel: FR.notifications.openSettingsLabel,
    },
  },
};

/** The « Notifications » line, null while the status is unknown or could not be read. */
export const toNotificationItem = (status: NotificationStatus | undefined) =>
  status === undefined ? null : NOTIFICATION_ITEMS[status];

/** Why the notifications could not be turned on. */
export const toNotificationErrorMessage = (error: NotificationError | null): string | null => {
  if (error === null) {
    return null;
  }

  return error.code === NotificationErrorCode.PHONE_NOT_REGISTERED
    ? FR.notifications.notRegistered
    : FR.notifications.enableFailed;
};
