import type { ResultAsync } from 'neverthrow';

import type { DomainErrorCode, GroupId } from '../shared/types';

/** A group name, once trimmed, has 1 to 80 characters (checked again by the server). */
export const MAX_GROUP_NAME_LENGTH = 80;

/** Days an invitation code stays valid when a group is created. */
export const INVITATION_VALIDITY_DAYS = 7;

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

/**
 * Port to the groups stored on the server. The device id lets the server limit
 * wrong codes per device as well as per account.
 */
export interface GroupRepository {
  create: (name: string, expiresInDays: number) => ResultAsync<CreatedGroup, GroupError>;
  preview: (code: string, deviceId: string) => ResultAsync<GroupPreview, GroupError>;
  join: (code: string, deviceId: string) => ResultAsync<GroupId, GroupError>;
}

export interface GroupServiceParams {
  groupRepository: GroupRepository;
}

export interface GroupService {
  createGroup: (name: string) => ResultAsync<CreatedGroup, GroupError>;
  previewGroup: (code: string, deviceId: string) => ResultAsync<GroupPreview, GroupError>;
  joinGroup: (code: string, deviceId: string) => ResultAsync<GroupId, GroupError>;
}
