import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { MY_GROUPS_QUERY_KEY } from './useMyGroups';
import { toQueryPromise } from '../screenState';
import { OPEN_MONTHS_QUERY_KEY } from '../settlement/useOpenMonths';
import { useServices } from '../StateProvider';
import type { CreatedGroup, GroupError } from '@taftafgo/domain/types';

/** Key of the creation, so that the screen shown next reads its invitation (useCreatedGroup). */
export const CREATE_GROUP_MUTATION_KEY = ['createGroup'] as const;

// Kept until dismissed: by default an unwatched mutation goes after 5 minutes, which could take
// the code away while it is being shared.
const FIRST_GROUP_OPTIONS = { mutationKey: CREATE_GROUP_MUTATION_KEY, gcTime: Infinity };

interface CreateGroupOptions {
  /** The user already has a group and creates another one from inside the app. */
  isOtherGroup?: boolean;
}

/**
 * Creates a group, its creator as admin. The first group of an account and its invitation stay in
 * the mutation cache until dismissed: the screen that shares the code reads them from there, even
 * after the screen that created the group is gone. Another group carries no key: the setup of the
 * account is over, and must not start again because of it. The balances are loaded again with the
 * groups, for the current month of the new one.
 */
export const useCreateGroup = (
  options: CreateGroupOptions = {},
): UseMutationResult<CreatedGroup, GroupError, string> => {
  const services = useServices();
  const queryClient = useQueryClient();
  const firstGroupOptions = options.isOtherGroup === true ? {} : FIRST_GROUP_OPTIONS;

  return useMutation<CreatedGroup, GroupError, string>({
    ...firstGroupOptions,
    mutationFn: (name) => toQueryPromise(services.groupService.createGroup(name)),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: MY_GROUPS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: OPEN_MONTHS_QUERY_KEY }),
      ]),
  });
};
