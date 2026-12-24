import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { SESSION_QUERY_KEY } from './useSession';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AuthError } from '@taftafgo/domain/types';

/**
 * Signs out of this device. Every other cached query goes with the session, and every mutation
 * kept in memory (a group just created) with them, so that the next account signed in on the
 * phone never sees the data of the previous one.
 */
export const useSignOut = (): UseMutationResult<void, AuthError, void> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, AuthError, void>({
    mutationFn: () => toQueryPromise(services.authService.signOut()),
    onSuccess: () => {
      // The session query itself is emptied, not removed: the screens that watch it must see
      // the change to switch to sign-in.
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== SESSION_QUERY_KEY[0],
      });
      queryClient.getMutationCache().clear();
      queryClient.setQueryData(SESSION_QUERY_KEY, null);
    },
  });
};
