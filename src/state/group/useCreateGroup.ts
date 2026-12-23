import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { MY_GROUPS_QUERY_KEY } from './useMyGroups';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { CreatedGroup, GroupError } from '@taftafgo/domain/types';

/** Key of the creation, so that the screen shown next reads its invitation (useCreatedGroup). */
export const CREATE_GROUP_MUTATION_KEY = ['createGroup'] as const;

/**
 * Creates a group, its creator as admin. The created group and its invitation stay in the
 * mutation cache until dismissed: the screen that shares the code reads them from there, even
 * after the screen that created the group is gone.
 */
export const useCreateGroup = (): UseMutationResult<CreatedGroup, GroupError, string> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<CreatedGroup, GroupError, string>({
    mutationKey: CREATE_GROUP_MUTATION_KEY,
    mutationFn: (name) => toQueryPromise(services.groupService.createGroup(name)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MY_GROUPS_QUERY_KEY }),
    // Kept until dismissed: by default an unwatched mutation goes after 5 minutes, which could
    // take the code away while it is being shared.
    gcTime: Infinity,
  });
};
