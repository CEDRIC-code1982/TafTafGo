import { useCallback, useEffect, useState } from 'react';

import { useServices } from '../StateProvider';
import type { NotificationTarget } from '@taftafgo/domain/types';

interface TappedNotification {
  /** Where the last notification tapped leads, until it is opened or dropped; null otherwise. */
  target: NotificationTarget | null;
  /** The notification was opened, or leads nowhere: it is forgotten. */
  onHandled: () => void;
}

/**
 * The notification the user has just tapped, the one that started the app included. To mount
 * once, at the root: the phone gives each tap a single time, and it is kept here while the
 * session, the account and the navigation get ready.
 */
export const useTappedNotification = (): TappedNotification => {
  const { notificationService } = useServices();
  const [target, setTarget] = useState<NotificationTarget | null>(null);

  useEffect(() => {
    // Without the taps the app still opens, on its first screen.
    return notificationService.watchTaps(setTarget).unwrapOr(undefined);
  }, [notificationService]);

  const handleHandled = useCallback(() => setTarget(null), []);

  return { target, onHandled: handleHandled };
};
