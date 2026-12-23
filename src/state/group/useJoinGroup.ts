import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { MY_GROUPS_QUERY_KEY } from './useMyGroups';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { GroupError, GroupId } from '@taftafgo/domain/types';

/**
 * Joins the group of an invitation code. The mutation stays pending until the groups are loaded
 * again, so that the button keeps spinning until the app shows the joined group.
 */
export const useJoinGroup = (): UseMutationResult<GroupId, GroupError, string> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<GroupId, GroupError, string>({
    mutationFn: (code) => toQueryPromise(services.groupService.joinGroup(code)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MY_GROUPS_QUERY_KEY }),
  });
};
