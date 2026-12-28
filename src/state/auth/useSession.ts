import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';

import { forgetAccount } from './forgetAccount';
import { SESSION_QUERY_KEY } from './sessionQueryKey';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AuthError, AuthSession } from '@taftafgo/domain/types';

/**
 * The signed-in account, or null when nobody is signed in on this device. The session is read
 * from the device even offline: only refreshing an expired one needs the network, and its failure
 * keeps the cached session, so that the user stays signed in.
 *
 * A session can also end without the user signing out, when the server refuses to refresh it (the
 * account was deleted from another phone): the data of that account is then dropped as well. Its
 * notifications stop too, but not here: useNotificationRegistration sees that nobody is signed in,
 * which also covers a session that ended while the app was closed.
 */
export const useSession = (): UseQueryResult<AuthSession | null, AuthError> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useQuery<AuthSession | null, AuthError>({
    queryKey: SESSION_QUERY_KEY,
    queryFn: async () => {
      // Read before the call: a sign-in that ends while it runs must not be taken for the
      // session that has just disappeared.
      const previousSession = queryClient.getQueryData<AuthSession | null>(SESSION_QUERY_KEY);
      const session = await toQueryPromise(services.authService.getSession());
      if (session === null && previousSession !== null && previousSession !== undefined) {
        await forgetAccount({ queryClient, queryCacheStorage: services.queryCacheStorage });
      }

      return session;
    },
    networkMode: 'always',
  });
};
