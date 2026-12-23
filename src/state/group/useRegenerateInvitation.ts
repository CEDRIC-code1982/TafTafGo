import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { getGroupDetailsQueryKey } from './useGroupDetails';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { GroupDetails, GroupError, GroupId, Invitation } from '@taftafgo/domain/types';

/**
 * Replaces the invitation code of a group. The new code is written to the cache at once: the
 * previous one no longer works, so it must not stay on screen if loading the group again fails.
 * The group is loaded again even after an error, which may come from an answer that got lost, or
 * from a role that changed.
 */
export const useRegenerateInvitation = (): UseMutationResult<Invitation, GroupError, GroupId> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<Invitation, GroupError, GroupId>({
    mutationFn: (groupId) => toQueryPromise(services.groupService.regenerateInvitation(groupId)),
    onSuccess: (invitation, groupId) => {
      queryClient.setQueryData<GroupDetails>(getGroupDetailsQueryKey(groupId), (details) => {
        if (details === undefined) {
          return undefined;
        }

        return { ...details, invitation };
      });
    },
    onSettled: (_invitation, _error, groupId) =>
      queryClient.invalidateQueries({ queryKey: getGroupDetailsQueryKey(groupId) }),
  });
};
