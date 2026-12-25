import type { QueryClient } from '@tanstack/react-query';

import { SESSION_QUERY_KEY } from './sessionQueryKey';
import type { StorageService } from '../../services/serviceContainer';
import { createQueryPersister } from '../persistence/queryPersister';

interface ForgetAccountParams {
  queryClient: QueryClient;
  /** Device store that keeps the query cache between two launches. */
  queryCacheStorage: StorageService;
}

/**
 * Drops everything the app knows about the account that just left. Every cached query goes with
 * the session, and every mutation kept in memory (a group just created) with them, so that the
 * next account signed in on the phone never sees the data of the previous one.
 */
export const forgetAccount = async (params: ForgetAccountParams): Promise<void> => {
  const { queryClient, queryCacheStorage } = params;
  // The session query itself is emptied, not removed: the screens that watch it must see the
  // change to switch to sign-in.
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== SESSION_QUERY_KEY[0],
  });
  queryClient.getMutationCache().clear();
  queryClient.setQueryData(SESSION_QUERY_KEY, null);
  // The persister writes the emptied cache one second later: without this, an app closed in
  // between would leave the old one on the device. Memory is emptied first, so that this late
  // write has nothing left to bring back.
  await createQueryPersister(queryCacheStorage).removeClient();
};
