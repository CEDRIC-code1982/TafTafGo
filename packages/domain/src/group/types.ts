import type { ResultAsync } from 'neverthrow';

import type { DeviceIdentity, DomainErrorCode, GroupId } from '../shared/types';

/** A group name, once trimmed, has 1 to 80 characters (checked again by the server). */
export const MAX_GROUP_NAME_LENGTH = 80;

/** Days an invitation code stays valid when a group is created. */
export const INVITATION_VALIDITY_DAYS = 7;

/** An invitation code has 8 characters, shown as two blocks of 4 ("K7QM-4XRP"). */
export const INVITATION_CODE_LENGTH = 8;

export const GroupErrorCode = {
  INVALID_GROUP_NAME: 'invalidGroupName',
  /** Unknown, expired, revoked or malformed: the app cannot tell them apart, on purpose. */
  INVALID_CODE: 'invalidCode',
  /** Too many wrong codes: wait retryAfterSeconds before trying again. */
  TOO_MANY_ATTEMPTS: 'tooManyAttempts',
  ALREADY_MEMBER: 'alreadyMember',
  /** An account administers at most 5 groups at a time. */
  GROUP_LIMIT_REACHED: 'groupLimitReached',
  /** A first name must be set before creating or joining a group. */
  PROFILE_REQUIRED: 'profileRequired',
} as const;
export type GroupErrorCode = (typeof GroupErrorCode)[keyof typeof GroupErrorCode];

export interface GroupError {
  code: GroupErrorCode | DomainErrorCode;
  /** Set with TOO_MANY_ATTEMPTS only. */
  retryAfterSeconds?: number;
}

export const MemberRole = {
  ADMIN: 'admin',
  MEMBER: 'member',
} as const;
export type MemberRole = (typeof MemberRole)[keyof typeof MemberRole];

/** A code to share with colleagues, and the instant it stops working (ISO 8601). */
export interface Invitation {
  code: string;
  expiresAt: string;
}

export interface CreatedGroup {
  groupId: GroupId;
  invitation: Invitation;
}

/** What a valid code shows before joining: enough to recognise the group, nothing more. */
export interface GroupPreview {
  name: string;
  memberCount: number;
  firstNames: string[];
}

/** A group the signed-in user belongs to, with their role in it. */
export interface MyGroup {
  id: GroupId;
  name: string;
  role: MemberRole;
  memberCount: number;
}

/**
 * Port to the groups stored on the server. The device id lets the server limit
 * wrong codes per device as well as per account.
 */
export interface GroupRepository {
  create: (name: string, expiresInDays: number) => ResultAsync<CreatedGroup, GroupError>;
  preview: (code: string, deviceId: string) => ResultAsync<GroupPreview, GroupError>;
  join: (code: string, deviceId: string) => ResultAsync<GroupId, GroupError>;
  /** Active memberships of the signed-in user, oldest first. */
  listMine: () => ResultAsync<MyGroup[], GroupError>;
}

export interface GroupServiceParams {
  groupRepository: GroupRepository;
  deviceIdentity: DeviceIdentity;
}

export interface GroupService {
  createGroup: (name: string) => ResultAsync<CreatedGroup, GroupError>;
  previewGroup: (code: string) => ResultAsync<GroupPreview, GroupError>;
  joinGroup: (code: string) => ResultAsync<GroupId, GroupError>;
  listMyGroups: () => ResultAsync<MyGroup[], GroupError>;
}
