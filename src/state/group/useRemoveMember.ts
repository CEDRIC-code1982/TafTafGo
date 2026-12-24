import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { MY_GROUPS_QUERY_KEY } from './useMyGroups';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { GroupError, GroupId, MemberId } from '@taftafgo/domain/types';

export interface MemberRemoval {
  /** The group on screen when the removal was asked: its messages stay with it. */
  groupId: GroupId;
  memberId: MemberId;
}

/**
 * Removes a member from a group. The groups and their members are loaded again even after an
 * error: the member may already be gone, or the role of the signed-in user may have changed.
 */
export const useRemoveMember = (): UseMutationResult<void, GroupError, MemberRemoval> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, GroupError, MemberRemoval>({
    mutationFn: (removal) => toQueryPromise(services.groupService.removeMember(removal.memberId)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: MY_GROUPS_QUERY_KEY }),
  });
};
