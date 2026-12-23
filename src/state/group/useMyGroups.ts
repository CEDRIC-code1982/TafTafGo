import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { GroupError, MyGroup } from '@taftafgo/domain/types';

/** Key of the query of the groups the signed-in user belongs to. */
export const MY_GROUPS_QUERY_KEY = ['myGroups'] as const;

/**
 * The groups the signed-in user belongs to, oldest first. Like the profile, the query runs even
 * offline, so that a first launch without network ends on an error to retry.
 */
export const useMyGroups = (): UseQueryResult<MyGroup[], GroupError> => {
  const services = useServices();

  return useQuery<MyGroup[], GroupError>({
    queryKey: MY_GROUPS_QUERY_KEY,
    queryFn: () => toQueryPromise(services.groupService.listMyGroups()),
    networkMode: 'always',
  });
};
