import type { Result } from 'neverthrow';

import { normalizeGroupName, normalizeInvitationCode, sortMembers } from './helper';
import {
  INVITATION_VALIDITY_DAYS,
  type GroupError,
  type GroupService,
  type GroupServiceParams,
} from './types';

interface CodeRequest {
  code: string;
  deviceId: string;
}

export const createGroupService = (params: GroupServiceParams): GroupService => {
  // A malformed code is refused before the device id is even read: no server attempt is spent.
  const toCodeRequest = (code: string): Result<CodeRequest, GroupError> =>
    normalizeInvitationCode(code).andThen((invitationCode) =>
      params.deviceIdentity.getDeviceId().map((deviceId) => ({ code: invitationCode, deviceId })),
    );

  const createGroup: GroupService['createGroup'] = (name) =>
    normalizeGroupName(name).asyncAndThen((groupName) =>
      params.groupRepository.create(groupName, INVITATION_VALIDITY_DAYS),
    );

  const previewGroup: GroupService['previewGroup'] = (code) =>
    toCodeRequest(code).asyncAndThen((request) =>
      params.groupRepository.preview(request.code, request.deviceId),
    );

  const joinGroup: GroupService['joinGroup'] = (code) =>
    toCodeRequest(code).asyncAndThen((request) =>
      params.groupRepository.join(request.code, request.deviceId),
    );

  const listMyGroups: GroupService['listMyGroups'] = () => params.groupRepository.listMine();

  const getGroupDetails: GroupService['getGroupDetails'] = (groupId) =>
    params.groupRepository
      .findDetails(groupId)
      .map((details) => ({ ...details, members: sortMembers(details.members) }));

  const regenerateInvitation: GroupService['regenerateInvitation'] = (groupId) =>
    params.groupRepository.regenerateInvitation(groupId, INVITATION_VALIDITY_DAYS);

  const leaveGroup: GroupService['leaveGroup'] = (groupId, successorId) =>
    params.groupRepository.leave(groupId, successorId);

  const removeMember: GroupService['removeMember'] = (memberId) =>
    params.groupRepository.removeMember(memberId);

  return {
    createGroup,
    previewGroup,
    joinGroup,
    listMyGroups,
    getGroupDetails,
    regenerateInvitation,
    leaveGroup,
    removeMember,
  };
};
