import { useMutation, type UseMutationResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { StatementError, StatementRequest } from '@taftafgo/domain/types';

/**
 * Creates the statement of a closed month and offers to share it. The names typed for it go into
 * the document and nowhere else: neither the cache on the phone nor the server gets them.
 */
export const useCreateStatement = (): UseMutationResult<void, StatementError, StatementRequest> => {
  const services = useServices();

  return useMutation<void, StatementError, StatementRequest>({
    mutationFn: (request) => toQueryPromise(services.statementService.createStatement(request)),
    // Offline, it fails at once: TanStack would otherwise pause the mutation, save it on the phone
    // with the names, then open the share sheet by surprise once the network is back.
    networkMode: 'always',
    // The names do not outlive the screen: TanStack would otherwise keep them in memory for five
    // more minutes, with the variables of the mutation.
    gcTime: 0,
  });
};
