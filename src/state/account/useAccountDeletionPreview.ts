import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { NOT_PERSISTED_META } from '../persistence/queryPersister';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { AccountError, GroupDeparture } from '@taftafgo/domain/types';

const ACCOUNT_DELETION_PREVIEW_QUERY_KEY = ['accountDeletionPreview'] as const;

/**
 * What deleting the account would do in each group, as the server sees it now. Someone decides
 * on these figures, so they are never served from a past visit: they leave the memory with the
 * screen and are not kept on the device.
 */
export const useAccountDeletionPreview = (): UseQueryResult<GroupDeparture[], AccountError> => {
  const services = useServices();

  return useQuery<GroupDeparture[], AccountError>({
    queryKey: ACCOUNT_DELETION_PREVIEW_QUERY_KEY,
    queryFn: () => toQueryPromise(services.accountService.previewDeletion()),
    // Without this, TanStack pauses the query offline and the screen would load for ever.
    networkMode: 'always',
    gcTime: 0,
    meta: NOT_PERSISTED_META,
  });
};
