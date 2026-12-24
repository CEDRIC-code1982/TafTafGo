import { err, ok, Result } from 'neverthrow';

import type {
  CreateGroupDto,
  GroupDetailsDto,
  GroupMemberDto,
  InvitationDto,
  JoinGroupDto,
  MemberRoleDto,
  MyGroupDto,
  PreviewGroupDto,
} from './apiSchemas';
import { CodeCheckStatus } from './tables';
import {
  DomainErrorCode,
  GroupErrorCode,
  MemberRole,
  toGroupId,
  toMemberId,
  type CreatedGroup,
  type GroupDetails,
  type GroupError,
  type GroupId,
  type GroupMember,
  type GroupPreview,
  type Invitation,
  type MyGroup,
} from '@taftafgo/domain/types';

interface CodeCheckDto {
  status: CodeCheckStatus;
  retry_after_seconds: number | null;
}

const UNEXPECTED_ERROR: GroupError = { code: DomainErrorCode.UNEXPECTED };

/** A refused code as a domain error; null when the code was accepted. */
const toCodeCheckError = (dto: CodeCheckDto): GroupError | null => {
  if (dto.status === CodeCheckStatus.INVALID_CODE) {
    return { code: GroupErrorCode.INVALID_CODE };
  }
  if (dto.status === CodeCheckStatus.TOO_MANY_ATTEMPTS) {
    return {
      code: GroupErrorCode.TOO_MANY_ATTEMPTS,
      retryAfterSeconds: dto.retry_after_seconds ?? 0,
    };
  }

  return null;
};

export const toCreatedGroup = (dto: CreateGroupDto): Result<CreatedGroup, GroupError> =>
  toGroupId(dto.group_id).map((groupId) => ({
    groupId,
    invitation: { code: dto.invitation_code, expiresAt: dto.expires_at },
  }));

export const toGroupPreview = (dto: PreviewGroupDto): Result<GroupPreview, GroupError> => {
  const codeCheckError = toCodeCheckError(dto);
  if (codeCheckError !== null) {
    return err(codeCheckError);
  }
  if (dto.group_name === null || dto.member_count === null || dto.first_names === null) {
    return err(UNEXPECTED_ERROR);
  }

  return ok({ name: dto.group_name, memberCount: dto.member_count, firstNames: dto.first_names });
};

export const toJoinedGroupId = (dto: JoinGroupDto): Result<GroupId, GroupError> => {
  const codeCheckError = toCodeCheckError(dto);
  if (codeCheckError !== null) {
    return err(codeCheckError);
  }
  if (dto.group_id === null) {
    return err(UNEXPECTED_ERROR);
  }

  return toGroupId(dto.group_id);
};

const toMemberRole = (dto: MemberRoleDto): MemberRole =>
  dto === 'ADMIN' ? MemberRole.ADMIN : MemberRole.MEMBER;

const toMyGroup = (dto: MyGroupDto): Result<MyGroup, GroupError> =>
  toGroupId(dto.group_id).map((id) => ({
    id,
    name: dto.group_name,
    role: toMemberRole(dto.member_role),
    memberCount: dto.member_count,
  }));

export const toMyGroups = (dtos: MyGroupDto[]): Result<MyGroup[], GroupError> =>
  Result.combine(dtos.map(toMyGroup));

const toGroupMember = (dto: GroupMemberDto): Result<GroupMember, GroupError> =>
  toMemberId(dto.member_id).map((id) => ({
    id,
    firstName: dto.first_name,
    role: toMemberRole(dto.member_role),
    isMe: dto.is_me,
  }));

/** The code and its expiry come together: null when the group has no code. */
const toCurrentInvitation = (dto: GroupDetailsDto): Invitation | null => {
  if (dto.invitation_code === null || dto.invitation_expires_at === null) {
    return null;
  }

  return { code: dto.invitation_code, expiresAt: dto.invitation_expires_at };
};

export const toGroupDetails = (dto: GroupDetailsDto): Result<GroupDetails, GroupError> =>
  Result.combine([toGroupId(dto.group_id), Result.combine(dto.members.map(toGroupMember))]).map(
    ([id, members]) => ({
      id,
      name: dto.group_name,
      members,
      invitation: toCurrentInvitation(dto),
    }),
  );

export const toInvitation = (dto: InvitationDto): Invitation => ({
  code: dto.invitation_code,
  expiresAt: dto.expires_at,
});
