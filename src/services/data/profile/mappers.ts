import type { ProfileDto } from './apiSchemas';
import type { Profile } from '@taftafgo/domain/types';

/** The profile of the signed-in user, or null when the server has no row for them. */
export const toProfile = (dtos: ProfileDto[]): Profile | null => {
  const [dto] = dtos;
  if (dto === undefined) {
    return null;
  }

  return { firstName: dto.first_name };
};
