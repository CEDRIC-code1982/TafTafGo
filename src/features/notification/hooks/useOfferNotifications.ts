import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { useCallback } from 'react';

import type { RootStackParamList } from '../../../navigation/types';
import { useNotificationInvitation } from '../../../state';
import type { NotificationAudience } from '../../../types/notificationAudience';

/**
 * Opens the invitation to turn the notifications on, at a moment when they make sense to the
 * user. It does nothing once the invitation was shown on this phone, or when the notifications are
 * already on, blocked or unsupported. The caller makes sure that no form is open in front.
 */
export const useOfferNotifications = (): ((audience: NotificationAudience) => void) => {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { isDue, isStillDue } = useNotificationInvitation();

  return useCallback(
    (audience: NotificationAudience) => {
      // « isDue » gives a new function once the phone has answered, so that a screen in front offers
      // again; « isStillDue » keeps the screen under the invitation from opening it a second time.
      if (isDue && isStillDue()) {
        navigation.navigate('EnableNotifications', { audience });
      }
    },
    [isDue, isStillDue, navigation],
  );
};
