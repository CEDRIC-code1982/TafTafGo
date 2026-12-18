import { err, ok, type Result } from 'neverthrow';

import { GroupErrorCode, MAX_GROUP_NAME_LENGTH, type GroupError } from './types';

// Same alphabet as the server: no 0, 1, I, L nor O, which read alike.
const INVITATION_CODE_PATTERN = /^[2-9A-HJKMNP-Z]{8}$/;
const CODE_SEPARATORS = /[\s-]/g;

/** Trims a group name and checks its length, as the server does. */
export const normalizeGroupName = (name: string): Result<string, GroupError> => {
  const groupName = name.trim();
  if (groupName.length === 0 || groupName.length > MAX_GROUP_NAME_LENGTH) {
    return err({ code: GroupErrorCode.INVALID_GROUP_NAME });
  }

  return ok(groupName);
};

/**
 * Turns a typed code into its canonical form: upper case, without the spaces
 * and dashes people add when they copy it ("abcd-efgh" → "ABCDEFGH"). A code
 * that cannot be one is refused here, without spending a server attempt.
 */
export const normalizeInvitationCode = (code: string): Result<string, GroupError> => {
  const invitationCode = code.replace(CODE_SEPARATORS, '').toUpperCase();
  if (!INVITATION_CODE_PATTERN.test(invitationCode)) {
    return err({ code: GroupErrorCode.INVALID_CODE });
  }

  return ok(invitationCode);
};
