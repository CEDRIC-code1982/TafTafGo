import { z } from 'zod';

import { SUPPORT_EMAIL } from '../../../../core/webPages';
import { FR } from '../../../../locales';
import {
  DomainErrorCode,
  MAX_FIRST_NAME_LENGTH,
  ProfileErrorCode,
  type ProfileError,
} from '@taftafgo/domain/types';

/** The first-name form, checked on submit. */
export const FIRST_NAME_FORM_SCHEMA = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, FR.firstName.required)
    .max(MAX_FIRST_NAME_LENGTH, FR.firstName.tooLong(MAX_FIRST_NAME_LENGTH)),
});

export type FirstNameForm = z.infer<typeof FIRST_NAME_FORM_SCHEMA>;

/** The message under the field for any reason the first name was not saved. */
export const toSaveErrorMessage = (error: ProfileError | null): string | undefined => {
  if (error === null) {
    return undefined;
  }
  if (error.code === ProfileErrorCode.INVALID_FIRST_NAME) {
    return FR.firstName.invalid(SUPPORT_EMAIL);
  }
  if (error.code === DomainErrorCode.OFFLINE) {
    return FR.firstName.offline;
  }

  return FR.firstName.unexpected;
};
