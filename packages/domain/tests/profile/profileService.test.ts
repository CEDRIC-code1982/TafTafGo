import { errAsync, okAsync } from 'neverthrow';

import { createProfileService } from '../../src/profile/profileService';
import { ProfileErrorCode, type ProfileRepository } from '../../src/profile/types';
import { DomainErrorCode } from '../../src/shared/types';

const createFakeRepository = (): jest.Mocked<ProfileRepository> => ({
  findMine: jest.fn<
    ReturnType<ProfileRepository['findMine']>,
    Parameters<ProfileRepository['findMine']>
  >(() => okAsync({ firstName: 'Léa' })),
  saveFirstName: jest.fn<
    ReturnType<ProfileRepository['saveFirstName']>,
    Parameters<ProfileRepository['saveFirstName']>
  >(() => okAsync(undefined)),
});

describe('profileService', () => {
  describe('getMyProfile', () => {
    it('returns the profile of the signed-in user', async () => {
      const profileRepository = createFakeRepository();
      const profileService = createProfileService({ profileRepository });

      const result = await profileService.getMyProfile();

      expect(result._unsafeUnwrap()).toEqual({ firstName: 'Léa' });
    });

    it('returns null while no first name was given', async () => {
      const profileRepository = createFakeRepository();
      profileRepository.findMine.mockReturnValueOnce(okAsync(null));
      const profileService = createProfileService({ profileRepository });

      const result = await profileService.getMyProfile();

      expect(result._unsafeUnwrap()).toBeNull();
    });
  });

  describe('setFirstName', () => {
    it('saves the trimmed first name and returns the new profile', async () => {
      const profileRepository = createFakeRepository();
      const profileService = createProfileService({ profileRepository });

      const result = await profileService.setFirstName('  Léa  ');

      expect(result._unsafeUnwrap()).toEqual({ firstName: 'Léa' });
      expect(profileRepository.saveFirstName).toHaveBeenCalledWith('Léa');
    });

    it('refuses a blank first name without calling the server', async () => {
      const profileRepository = createFakeRepository();
      const profileService = createProfileService({ profileRepository });

      const result = await profileService.setFirstName(' ');

      expect(result._unsafeUnwrapErr()).toEqual({ code: ProfileErrorCode.INVALID_FIRST_NAME });
      expect(profileRepository.saveFirstName).not.toHaveBeenCalled();
    });

    it('passes the errors of the server through', async () => {
      const profileRepository = createFakeRepository();
      profileRepository.saveFirstName.mockReturnValueOnce(
        errAsync({ code: DomainErrorCode.OFFLINE }),
      );
      const profileService = createProfileService({ profileRepository });

      const result = await profileService.setFirstName('Léa');

      expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
    });
  });
});
