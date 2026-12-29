import { focusManager, matchMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { ACCOUNT_DEPARTURE_MUTATION_KEY } from '../auth/accountDepartureMutationKey';
import { useSession } from '../auth/useSession';
import { useServices } from '../StateProvider';
import { NotificationStatus, type LocalDate } from '@taftafgo/domain/types';

/**
 * Keeps what the server knows of this phone in step with who uses it. To mount once, at the root,
 * whether someone is signed in or not. It runs at launch, when the account changes, and each time
 * the app comes back to the foreground. It never asks the user for anything.
 *
 * - Someone is signed in: the phone is registered again, at most once a day. The server only
 *   drops a phone it has not heard from for months, so a day is more than enough, and an app
 *   opened ten times a day does not write ten times. A registration that failed does not count,
 *   nor does one followed by a sign-out that failed, and neither does a day without the
 *   permission: granting it in the settings of the phone takes effect as soon as the user is back
 *   in the app. So does turning it off, which makes the server forget the phone.
 * - Nobody is signed in: the phone is forgotten. This covers the sessions that end without the
 *   user signing out (an account deleted from another phone, a session the server refuses), where
 *   the next person to use the phone would otherwise read the messages of the former account.
 * - The session cannot be read: only the removals already decided go on.
 */
export const useNotificationRegistration = () => {
  const { clock, notificationService } = useServices();
  const queryClient = useQueryClient();
  const session = useSession();
  const userId = session.data?.userId;
  const isSignedOut = session.data === null;
  const isSessionSettled = session.data !== undefined || session.isError;

  useEffect(() => {
    if (!isSessionSettled) {
      return undefined;
    }

    let renewedOn: LocalDate | null = null;
    let departureCount = 0;
    let isRunning = false;

    // A departure makes the server forget the phone, even when it fails in the end and the user
    // stays signed in: what was registered earlier in the day no longer counts.
    const stopWatchingDepartures = queryClient.getMutationCache().subscribe((event) => {
      if (
        event.type === 'updated' &&
        matchMutation({ mutationKey: ACCOUNT_DEPARTURE_MUTATION_KEY }, event.mutation)
      ) {
        renewedOn = null;
        departureCount += 1;
      }
    });

    const renewRegistration = async () => {
      // The sign-out has already forgotten the phone, and the session is about to close.
      if (queryClient.isMutating({ mutationKey: ACCOUNT_DEPARTURE_MUTATION_KEY }) > 0) {
        return;
      }
      const status = await notificationService.getStatus();
      if (status.isErr()) {
        renewedOn = null;

        return;
      }
      if (status.value !== NotificationStatus.ENABLED) {
        renewedOn = null;
        // Every time, unlike a renewal: this is what forgets a phone that was just turned off.
        await notificationService.refreshRegistration();

        return;
      }
      const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const today = clock.today(timeZone).unwrapOr(null);
      if (today !== null && today === renewedOn) {
        return;
      }
      const departureCountAtStart = departureCount;
      const registration = await notificationService.refreshRegistration();
      const isRenewed = registration.isOk() && departureCountAtStart === departureCount;
      renewedOn = isRenewed ? today : null;
    };

    const synchronize = async () => {
      if (isSignedOut) {
        await notificationService.forgetPhone();

        return;
      }
      if (userId !== undefined) {
        await renewRegistration();
      }
      // After the registration, which may already have settled some of them.
      await notificationService.retryPendingRemoval();
    };

    const handleForeground = async () => {
      if (isRunning) {
        return;
      }
      isRunning = true;
      await synchronize();
      isRunning = false;
    };

    void handleForeground();

    const stopWatchingFocus = focusManager.subscribe((isFocused) => {
      if (isFocused) {
        void handleForeground();
      }
    });

    return () => {
      stopWatchingDepartures();
      stopWatchingFocus();
    };
  }, [clock, isSessionSettled, isSignedOut, notificationService, queryClient, userId]);
};
