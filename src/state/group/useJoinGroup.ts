import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { MY_GROUPS_QUERY_KEY } from './useMyGroups';
import { toQueryPromise } from '../screenState';
import { CLOSED_MONTHS_QUERY_KEY } from '../settlement/useClosedMonths';
import { OPEN_MONTHS_QUERY_KEY } from '../settlement/useOpenMonths';
import { useServices } from '../StateProvider';
import { TRIPS_QUERY_KEY } from '../trip/useTrips';
import type { GroupError, GroupId } from '@taftafgo/domain/types';

/**
 * Joins the group of an invitation code. The mutation stays pending until the groups are loaded
 * again, so that the button keeps spinning until the app shows the joined group. The trips and
 * the balances on screen are loaded again too: those of the joined group now belong there.
 */
export const useJoinGroup = (): UseMutationResult<GroupId, GroupError, string> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<GroupId, GroupError, string>({
    mutationFn: (code) => toQueryPromise(services.groupService.joinGroup(code)),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: MY_GROUPS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: OPEN_MONTHS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: CLOSED_MONTHS_QUERY_KEY }),
      ]),
  });
};
