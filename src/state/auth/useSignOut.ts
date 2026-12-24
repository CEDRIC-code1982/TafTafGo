import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { forgetAccount } from './forgetAccount';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AuthError } from '@taftafgo/domain/types';

/** Signs out of this device, which then forgets the data of the account. */
export const useSignOut = (): UseMutationResult<void, AuthError, void> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, AuthError, void>({
    mutationFn: () => toQueryPromise(services.authService.signOut()),
    onSuccess: () => forgetAccount({ queryClient, queryCacheStorage: services.queryCacheStorage }),
  });
};
