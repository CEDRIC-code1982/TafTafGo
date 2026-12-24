import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { MY_PROFILE_QUERY_KEY } from './useMyProfile';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { Profile, ProfileError } from '@taftafgo/domain/types';

/**
 * Saves the first name of the signed-in user. The saved profile becomes the profile query at
 * once, so that the screen that asked for it moves on without a reload.
 */
export const useSetFirstName = (): UseMutationResult<Profile, ProfileError, string> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<Profile, ProfileError, string>({
    mutationFn: (firstName) => toQueryPromise(services.profileService.setFirstName(firstName)),
    onSuccess: (profile) => {
      queryClient.setQueryData(MY_PROFILE_QUERY_KEY, profile);
    },
  });
};
