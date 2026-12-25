import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { SESSION_QUERY_KEY } from './sessionQueryKey';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AuthError, AuthSession } from '@taftafgo/domain/types';

/**
 * Signs in with the code a sign-in link brought back to the app. The session it opens becomes the
 * session query at once, so that screens waiting for a signed-in user show without a reload.
 */
export const useCompleteSignIn = (): UseMutationResult<AuthSession, AuthError, string> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<AuthSession, AuthError, string>({
    mutationFn: (code) => toQueryPromise(services.authService.completeSignIn(code)),
    onSuccess: (session) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, session);
    },
  });
};
