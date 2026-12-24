import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { SESSION_QUERY_KEY } from './sessionQueryKey';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AuthError, AuthSession } from '@taftafgo/domain/types';

export interface EmailCodeSignIn {
  email: string;
  code: string;
}

/**
 * Signs in with the code of the sign-in e-mail, typed in the app. The session it opens becomes the
 * session query at once, so that screens waiting for a signed-in user show without a reload.
 */
export const useSignInWithEmailCode = (): UseMutationResult<
  AuthSession,
  AuthError,
  EmailCodeSignIn
> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<AuthSession, AuthError, EmailCodeSignIn>({
    mutationFn: ({ email, code }) =>
      toQueryPromise(services.authService.signInWithEmailCode(email, code)),
    onSuccess: (session) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, session);
    },
  });
};
