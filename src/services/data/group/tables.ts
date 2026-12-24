import { DomainErrorCode, GroupErrorCode } from '@taftafgo/domain/types';

/** Server functions of the group domain. */
export const GroupRpc = {
  CREATE: 'create_group',
  PREVIEW: 'preview_group',
  JOIN: 'join_group',
  LIST_MINE: 'list_my_groups',
  GET_DETAILS: 'get_group_details',
  REGENERATE_INVITATION: 'regenerate_invitation_code',
  LEAVE: 'leave_group',
  REMOVE_MEMBER: 'remove_member',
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
 * Exceptions the group functions raise, as domain codes. INVALID_DEVICE,
 * INVALID_EXPIRY and CANNOT_REMOVE_SELF are left out on purpose: the app always
 * sends a valid device id and expiry, and offers no way to remove oneself, so
 * they can only mean a bug and read as unexpected.
 */
export const GROUP_SERVER_ERRORS: ReadonlyMap<string, GroupErrorCode | DomainErrorCode> = new Map<
  string,
  GroupErrorCode | DomainErrorCode
>([
  ['ALREADY_MEMBER', GroupErrorCode.ALREADY_MEMBER],
  ['BALANCE_NOT_SETTLED', GroupErrorCode.BALANCE_NOT_SETTLED],
  ['GROUP_LIMIT_REACHED', GroupErrorCode.GROUP_LIMIT_REACHED],
  ['INVALID_GROUP_NAME', GroupErrorCode.INVALID_GROUP_NAME],
  ['NOT_ADMIN', GroupErrorCode.NOT_ADMIN],
  ['PROFILE_REQUIRED', GroupErrorCode.PROFILE_REQUIRED],
  ['SUCCESSOR_REQUIRED', GroupErrorCode.SUCCESSOR_REQUIRED],
  ['TRANSFER_PENDING', GroupErrorCode.TRANSFER_PENDING],
  ['TRIP_TO_VALIDATE', GroupErrorCode.TRIP_TO_VALIDATE],
  ['TRIP_UPCOMING', GroupErrorCode.TRIP_UPCOMING],
  ['MEMBER_NOT_FOUND', DomainErrorCode.NOT_FOUND],
  ['SUCCESSOR_NOT_FOUND', DomainErrorCode.NOT_FOUND],
  ['NOT_MEMBER', DomainErrorCode.FORBIDDEN],
]);
