import { ProfileErrorCode } from '@taftafgo/domain/types';

/** Server functions of the profile domain. */
export const ProfileRpc = {
  GET_MINE: 'get_my_profile',
  SET: 'set_profile',
} as const;
export type ProfileRpc = (typeof ProfileRpc)[keyof typeof ProfileRpc];

/** Exceptions the profile functions raise, as domain codes. */
export const PROFILE_SERVER_ERRORS: ReadonlyMap<string, ProfileErrorCode> = new Map([
  ['INVALID_FIRST_NAME', ProfileErrorCode.INVALID_FIRST_NAME],
]);
