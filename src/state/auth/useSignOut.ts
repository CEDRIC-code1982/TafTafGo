import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { ACCOUNT_DEPARTURE_MUTATION_KEY } from './accountDepartureMutationKey';
import { forgetAccount } from './forgetAccount';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AuthError } from '@taftafgo/domain/types';

/**
 * Signs out of this device, which then forgets the data of the account and stops receiving its
 * notifications.
 */
export const useSignOut = (): UseMutationResult<void, AuthError, void> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, AuthError, void>({
    mutationKey: ACCOUNT_DEPARTURE_MUTATION_KEY,
    mutationFn: async () => {
      // The phone first: once the session is closed, a notification of this account could still
      // show to whoever uses the phone next. It never fails and takes a few seconds at most.
      await services.notificationService.forgetPhone();
      await toQueryPromise(services.authService.signOut());
    },
    // Only this device has to forget the session: without this, TanStack would keep the request
    // offline and the user would stay signed in without knowing why.
    networkMode: 'always',
    onSuccess: () => forgetAccount({ queryClient, queryCacheStorage: services.queryCacheStorage }),
    onError: () => {
      // Still signed in, on a phone that has just stopped receiving: it is registered again. If
      // that fails too, useNotificationRegistration does it the next time the app comes back to
      // the foreground.
      void services.notificationService.refreshRegistration();
    },
  });
};
