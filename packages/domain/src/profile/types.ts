import type { ResultAsync } from 'neverthrow';

import type { DomainErrorCode } from '../shared/types';

/** A first name, once trimmed, has 1 to 40 characters (checked again by the server). */
export const MAX_FIRST_NAME_LENGTH = 40;

export const ProfileErrorCode = {
  INVALID_FIRST_NAME: 'invalidFirstName',
} as const;
export type ProfileErrorCode = (typeof ProfileErrorCode)[keyof typeof ProfileErrorCode];

export interface ProfileError {
  code: ProfileErrorCode | DomainErrorCode;
}

/** What colleagues see of the signed-in user in their groups. */
export interface Profile {
  firstName: string;
}

/** Port to the profile of the signed-in user, stored on the server. */
export interface ProfileRepository {
  /** The profile, or null while the user has not given a first name yet. */
  findMine: () => ResultAsync<Profile | null, ProfileError>;
  saveFirstName: (firstName: string) => ResultAsync<void, ProfileError>;
}

export interface ProfileServiceParams {
  profileRepository: ProfileRepository;
}

export interface ProfileService {
  getMyProfile: () => ResultAsync<Profile | null, ProfileError>;
  setFirstName: (firstName: string) => ResultAsync<Profile, ProfileError>;
}
