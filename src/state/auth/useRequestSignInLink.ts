import { useMutation, type UseMutationResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AuthError } from '@taftafgo/domain/types';

/** Sends a sign-in link to the given e-mail address. */
export const useRequestSignInLink = (): UseMutationResult<void, AuthError, string> => {
  const services = useServices();

  return useMutation<void, AuthError, string>({
    mutationFn: (email) => toQueryPromise(services.authService.requestSignInLink(email)),
  });
};
