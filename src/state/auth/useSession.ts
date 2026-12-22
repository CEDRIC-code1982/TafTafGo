import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AuthError, AuthSession } from '@taftafgo/domain/types';

/** Key of the session query, kept in the device cache so that the user stays signed in offline. */
export const SESSION_QUERY_KEY = ['session'] as const;

/**
 * The signed-in account, or null when nobody is signed in on this device. The session is read
 * from the device even offline: only refreshing an expired one needs the network, and its failure
 * keeps the cached session, so that the user stays signed in.
 */
export const useSession = (): UseQueryResult<AuthSession | null, AuthError> => {
  const services = useServices();

  return useQuery<AuthSession | null, AuthError>({
    queryKey: SESSION_QUERY_KEY,
    queryFn: () => toQueryPromise(services.authService.getSession()),
    networkMode: 'always',
  });
};
