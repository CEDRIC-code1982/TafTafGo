import { z } from 'zod';

import { FR } from '../../../../locales';
import {
  DomainErrorCode,
  GroupErrorCode,
  MAX_GROUP_NAME_LENGTH,
  type GroupError,
} from '@taftafgo/domain/types';

/** The group form, checked on submit. */
export const CREATE_GROUP_FORM_SCHEMA = z.object({
  name: z
    .string()
    .trim()
    .min(1, FR.createGroup.required)
    .max(MAX_GROUP_NAME_LENGTH, FR.createGroup.tooLong(MAX_GROUP_NAME_LENGTH)),
});

export type CreateGroupForm = z.infer<typeof CREATE_GROUP_FORM_SCHEMA>;

/** The message under the field for any reason the group was not created. */
export const toCreateErrorMessage = (error: GroupError | null): string | undefined => {
  if (error === null) {
    return undefined;
  }
  if (error.code === GroupErrorCode.INVALID_GROUP_NAME) {
    return FR.createGroup.invalid;
  }
  if (error.code === GroupErrorCode.GROUP_LIMIT_REACHED) {
    return FR.createGroup.limitReached;
  }
  if (error.code === DomainErrorCode.OFFLINE) {
    return FR.createGroup.offline;
  }

  return FR.createGroup.unexpected;
};
