import { GroupErrorCode } from '@taftafgo/domain/types';

/** Server functions of the group domain. */
export const GroupRpc = {
  CREATE: 'create_group',
  PREVIEW: 'preview_group',
  JOIN: 'join_group',
  LIST_MINE: 'list_my_groups',
  GET_DETAILS: 'get_group_details',
  REGENERATE_INVITATION: 'regenerate_invitation_code',
} as const;
export type GroupRpc = (typeof GroupRpc)[keyof typeof GroupRpc];

/** Status of a code check, returned rather than raised so that a failure is counted. */
export const CodeCheckStatus = {
  OK: 'OK',
  INVALID_CODE: 'INVALID_CODE',
  TOO_MANY_ATTEMPTS: 'TOO_MANY_ATTEMPTS',
} as const;
export type CodeCheckStatus = (typeof CodeCheckStatus)[keyof typeof CodeCheckStatus];

/**
 * Exceptions the group functions raise, as domain codes. INVALID_DEVICE and
 * INVALID_EXPIRY are left out on purpose: the app always sends a valid device
 * id and expiry, so they can only mean a bug and read as unexpected.
 */
export const GROUP_SERVER_ERRORS: ReadonlyMap<string, GroupErrorCode> = new Map([
  ['ALREADY_MEMBER', GroupErrorCode.ALREADY_MEMBER],
  ['GROUP_LIMIT_REACHED', GroupErrorCode.GROUP_LIMIT_REACHED],
  ['INVALID_GROUP_NAME', GroupErrorCode.INVALID_GROUP_NAME],
  ['NOT_ADMIN', GroupErrorCode.NOT_ADMIN],
  ['PROFILE_REQUIRED', GroupErrorCode.PROFILE_REQUIRED],
]);
