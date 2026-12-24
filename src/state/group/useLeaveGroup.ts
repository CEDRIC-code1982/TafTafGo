import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { MY_GROUPS_QUERY_KEY } from './useMyGroups';
import { toQueryPromise } from '../screenState';
import { CLOSED_MONTHS_QUERY_KEY } from '../settlement/useClosedMonths';
import { OPEN_MONTHS_QUERY_KEY } from '../settlement/useOpenMonths';
import { useServices } from '../StateProvider';
import { TRIPS_QUERY_KEY } from '../trip/useTrips';
import type { GroupError, GroupId, MemberId, MyGroup } from '@taftafgo/domain/types';

export interface GroupDeparture {
  groupId: GroupId;
  /** The member who becomes admin, when the only admin leaves the others. */
  successorId: MemberId | null;
}

/**
 * Leaves a group. It goes out of the list at once, so that the screens move on to another group, or
 * to the choice of a first one, even if loading the groups again fails. After a refusal the group
 * is loaded again: its members or its admin may have changed since it was shown.
 */
export const useLeaveGroup = (): UseMutationResult<void, GroupError, GroupDeparture> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, GroupError, GroupDeparture>({
    mutationFn: (departure) =>
      toQueryPromise(services.groupService.leaveGroup(departure.groupId, departure.successorId)),
    onSuccess: (_nothing, departure) => {
      queryClient.setQueryData<MyGroup[]>(MY_GROUPS_QUERY_KEY, (groups) =>
        groups?.filter((group) => group.id !== departure.groupId),
      );

      return Promise.all([
        queryClient.invalidateQueries({ queryKey: MY_GROUPS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: OPEN_MONTHS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: CLOSED_MONTHS_QUERY_KEY }),
      ]);
    },
    onError: () => queryClient.invalidateQueries({ queryKey: MY_GROUPS_QUERY_KEY }),
  });
};
