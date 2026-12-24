import { skipToken, useQuery, type UseQueryResult } from '@tanstack/react-query';

import { MY_GROUPS_QUERY_KEY } from './useMyGroups';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { GroupDetails, GroupError, GroupId } from '@taftafgo/domain/types';

/**
 * Key of the members and the code of one group. It starts like the one of the groups: joining or
 * creating a group loads the details on screen again too.
 */
export const getGroupDetailsQueryKey = (groupId: GroupId | undefined) =>
  [...MY_GROUPS_QUERY_KEY, 'details', groupId] as const;

/** The members and the invitation code of a group. The query waits for the group to be known. */
export const useGroupDetails = (
  groupId: GroupId | undefined,
): UseQueryResult<GroupDetails, GroupError> => {
  const services = useServices();

  const queryFn =
    groupId === undefined
      ? skipToken
      : () => toQueryPromise(services.groupService.getGroupDetails(groupId));

  return useQuery<GroupDetails, GroupError>({
    queryKey: getGroupDetailsQueryKey(groupId),
    queryFn,
    networkMode: 'always',
  });
};
