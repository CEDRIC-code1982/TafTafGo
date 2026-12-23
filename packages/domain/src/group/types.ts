import type { ResultAsync } from 'neverthrow';

import type { DeviceIdentity, DomainErrorCode, GroupId, MemberId } from '../shared/types';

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
  /** Only the admin of a group replaces its invitation code. */
  NOT_ADMIN: 'notAdmin',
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

/** Someone who currently belongs to a group. */
export interface GroupMember {
  id: MemberId;
  /** Null once the member deleted their account. */
  firstName: string | null;
  role: MemberRole;
  isMe: boolean;
}

/** A group as its members see it: who belongs to it, and the code to invite colleagues. */
export interface GroupDetails {
  id: GroupId;
  name: string;
  members: GroupMember[];
  /** The code that was not replaced, expired or not; null when the group has none. */
  invitation: Invitation | null;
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
  /** A group the signed-in user currently belongs to, its members in no particular order. */
  findDetails: (groupId: GroupId) => ResultAsync<GroupDetails, GroupError>;
  /** Replaces the invitation code: the previous one stops working at once. */
  regenerateInvitation: (
    groupId: GroupId,
    expiresInDays: number,
  ) => ResultAsync<Invitation, GroupError>;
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
  /** Members come sorted: the admin, the signed-in user, then the others by first name. */
  getGroupDetails: (groupId: GroupId) => ResultAsync<GroupDetails, GroupError>;
  regenerateInvitation: (groupId: GroupId) => ResultAsync<Invitation, GroupError>;
}
