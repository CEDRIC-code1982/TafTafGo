import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { SESSION_QUERY_KEY } from './sessionQueryKey';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AuthError, AuthSession } from '@taftafgo/domain/types';

export interface PasswordSignIn {
  email: string;
  password: string;
}

/**
 * Signs in to a demonstration account with its password. Like the code of the e-mail, the
 * session it opens becomes the session query at once.
 */
export const useSignInWithPassword = (): UseMutationResult<
  AuthSession,
  AuthError,
  PasswordSignIn
> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<AuthSession, AuthError, PasswordSignIn>({
    mutationFn: ({ email, password }) =>
      toQueryPromise(services.authService.signInWithPassword(email, password)),
    // Offline, it fails at once: TanStack would otherwise pause the mutation, and a paused
    // mutation is saved on the phone with its variables, the password included.
    networkMode: 'always',
    // The password does not outlive the screen: TanStack would otherwise keep it in memory for
    // five more minutes, with the variables of the mutation.
    gcTime: 0,
    onSuccess: (session) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, session);
    },
  });
};
