import { err, ok, type Result } from 'neverthrow';

import { MAX_FIRST_NAME_LENGTH, ProfileErrorCode, type ProfileError } from './types';

/**
 * Trims a first name and checks its length as the server does: in characters
 * (code points), so that "Zoë" or a name with an emoji counts like any other.
 */
export const normalizeFirstName = (firstName: string): Result<string, ProfileError> => {
  const trimmedFirstName = firstName.trim();
  const length = Array.from(trimmedFirstName).length;
  if (length === 0 || length > MAX_FIRST_NAME_LENGTH) {
    return err({ code: ProfileErrorCode.INVALID_FIRST_NAME });
  }

  return ok(trimmedFirstName);
};
