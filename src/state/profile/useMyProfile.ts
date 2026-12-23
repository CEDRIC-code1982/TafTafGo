import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { Profile, ProfileError } from '@taftafgo/domain/types';

/** Key of the profile query of the signed-in user. */
export const MY_PROFILE_QUERY_KEY = ['myProfile'] as const;

/**
 * The profile of the signed-in user, or null while they have not given a first name. The query
 * runs even offline, so that a first launch without network ends on an error to retry rather
 * than on a query paused for ever.
 */
export const useMyProfile = (): UseQueryResult<Profile | null, ProfileError> => {
  const services = useServices();

  return useQuery<Profile | null, ProfileError>({
    queryKey: MY_PROFILE_QUERY_KEY,
    queryFn: () => toQueryPromise(services.profileService.getMyProfile()),
    networkMode: 'always',
  });
};
