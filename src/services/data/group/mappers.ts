import { err, ok, Result } from 'neverthrow';

import type { CreateGroupDto, JoinGroupDto, MyGroupDto, PreviewGroupDto } from './apiSchemas';
import { CodeCheckStatus } from './tables';
import {
  DomainErrorCode,
  GroupErrorCode,
  MemberRole,
  toGroupId,
  type CreatedGroup,
  type GroupError,
  type GroupId,
  type GroupPreview,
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

const toMyGroup = (dto: MyGroupDto): Result<MyGroup, GroupError> =>
  toGroupId(dto.group_id).map((id) => ({
    id,
    name: dto.group_name,
    role: dto.member_role === 'ADMIN' ? MemberRole.ADMIN : MemberRole.MEMBER,
    memberCount: dto.member_count,
  }));

export const toMyGroups = (dtos: MyGroupDto[]): Result<MyGroup[], GroupError> =>
  Result.combine(dtos.map(toMyGroup));
