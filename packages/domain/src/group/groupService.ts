import { normalizeGroupName, normalizeInvitationCode } from './helper';
import { INVITATION_VALIDITY_DAYS, type GroupService, type GroupServiceParams } from './types';

export const createGroupService = (params: GroupServiceParams): GroupService => {
  const createGroup: GroupService['createGroup'] = (name) =>
    normalizeGroupName(name).asyncAndThen((groupName) =>
      params.groupRepository.create(groupName, INVITATION_VALIDITY_DAYS),
    );

  const previewGroup: GroupService['previewGroup'] = (code, deviceId) =>
    normalizeInvitationCode(code).asyncAndThen((invitationCode) =>
      params.groupRepository.preview(invitationCode, deviceId),
    );

  const joinGroup: GroupService['joinGroup'] = (code, deviceId) =>
    normalizeInvitationCode(code).asyncAndThen((invitationCode) =>
      params.groupRepository.join(invitationCode, deviceId),
    );

  return { createGroup, previewGroup, joinGroup };
};
