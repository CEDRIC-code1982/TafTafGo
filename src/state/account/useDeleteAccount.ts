import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { ACCOUNT_DEPARTURE_MUTATION_KEY } from '../auth/accountDepartureMutationKey';
import { forgetAccount } from '../auth/forgetAccount';
import { SESSION_QUERY_KEY } from '../auth/sessionQueryKey';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AccountError } from '@taftafgo/domain/types';

interface DeleteAccountParams {
  /** Called once the account no longer exists, even if the screen that asked is gone. */
  onDeleted: () => void;
}

/** Deletes the account of the signed-in user, then forgets it on this device. */
export const useDeleteAccount = (
  params: DeleteAccountParams,
): UseMutationResult<void, AccountError, void> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, AccountError, void>({
    mutationKey: ACCOUNT_DEPARTURE_MUTATION_KEY,
    mutationFn: () => toQueryPromise(services.accountService.deleteMyAccount()),
    // Without this, TanStack would keep the request offline and delete the account much later.
    networkMode: 'always',
    onSuccess: async () => {
      // The server deleted the phones with the account. This one still has to clear what it
      // shows and to stop receiving. It never fails and takes a few seconds at most.
      await services.notificationService.forgetPhone();
      // The session on the phone outlives the account. The answer does not matter: the server
      // may refuse to close the session of an account it no longer knows.
      await services.authService.signOut();
      await forgetAccount({ queryClient, queryCacheStorage: services.queryCacheStorage });
      params.onDeleted();
    },
    onError: () => {
      // The answer may have been lost after the account was deleted. The session is read again:
      // once the server has refused it, it is gone, and useSession drops what is left.
      void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    },
  });
};
