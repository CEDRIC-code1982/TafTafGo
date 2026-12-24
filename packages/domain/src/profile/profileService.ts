import { normalizeFirstName } from './helper';
import type { ProfileService, ProfileServiceParams } from './types';

export const createProfileService = (params: ProfileServiceParams): ProfileService => {
  const getMyProfile: ProfileService['getMyProfile'] = () => params.profileRepository.findMine();

  const setFirstName: ProfileService['setFirstName'] = (firstName) =>
    normalizeFirstName(firstName).asyncAndThen((name) =>
      params.profileRepository.saveFirstName(name).map(() => ({ firstName: name })),
    );

  return { getMyProfile, setFirstName };
};
