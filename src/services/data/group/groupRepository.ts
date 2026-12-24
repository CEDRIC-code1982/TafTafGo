import {
  createGroupResponseSchema,
  groupDetailsResponseSchema,
  joinGroupResponseSchema,
  listMyGroupsResponseSchema,
  previewGroupResponseSchema,
  regenerateInvitationResponseSchema,
  voidResponseSchema,
} from './apiSchemas';
import {
  toCreatedGroup,
  toGroupDetails,
  toGroupPreview,
  toInvitation,
  toJoinedGroupId,
  toMyGroups,
} from './mappers';
import { GROUP_SERVER_ERRORS, GroupRpc } from './tables';
import type { SupabaseService } from '../../infra/supabase';
import { callRpc } from '../shared/callRpc';
import type { GroupRepository } from '@taftafgo/domain/types';

export interface GroupRepositoryParams {
  supabaseService: SupabaseService;
}

/** Implements GroupRepository over the group functions of the server. */
export const createGroupRepository = (params: GroupRepositoryParams): GroupRepository => {
  const supabaseService = params.supabaseService;
  const serverErrors = GROUP_SERVER_ERRORS;

  const create: GroupRepository['create'] = (name, expiresInDays) =>
    callRpc({
      supabaseService,
      name: GroupRpc.CREATE,
      args: { p_name: name, p_expires_in_days: expiresInDays },
      schema: createGroupResponseSchema,
      serverErrors,
    }).andThen(([row]) => toCreatedGroup(row));

  const preview: GroupRepository['preview'] = (code, deviceId) =>
    callRpc({
      supabaseService,
      name: GroupRpc.PREVIEW,
      args: { p_code: code, p_device_id: deviceId },
      schema: previewGroupResponseSchema,
      serverErrors,
    }).andThen(([row]) => toGroupPreview(row));

  const join: GroupRepository['join'] = (code, deviceId) =>
    callRpc({
      supabaseService,
      name: GroupRpc.JOIN,
      args: { p_code: code, p_device_id: deviceId },
      schema: joinGroupResponseSchema,
      serverErrors,
    }).andThen(([row]) => toJoinedGroupId(row));

  const listMine: GroupRepository['listMine'] = () =>
    callRpc({
      supabaseService,
      name: GroupRpc.LIST_MINE,
      schema: listMyGroupsResponseSchema,
      serverErrors,
    }).andThen(toMyGroups);

  const findDetails: GroupRepository['findDetails'] = (groupId) =>
    callRpc({
      supabaseService,
      name: GroupRpc.GET_DETAILS,
      args: { p_group_id: groupId },
      schema: groupDetailsResponseSchema,
      serverErrors,
    }).andThen(([row]) => toGroupDetails(row));

  const regenerateInvitation: GroupRepository['regenerateInvitation'] = (groupId, expiresInDays) =>
    callRpc({
      supabaseService,
      name: GroupRpc.REGENERATE_INVITATION,
      args: { p_group_id: groupId, p_expires_in_days: expiresInDays },
      schema: regenerateInvitationResponseSchema,
      serverErrors,
    }).map(([row]) => toInvitation(row));

  const leave: GroupRepository['leave'] = (groupId, successorId) =>
    callRpc({
      supabaseService,
      name: GroupRpc.LEAVE,
      args: { p_group_id: groupId, p_successor_id: successorId },
      schema: voidResponseSchema,
      serverErrors,
    }).map(() => undefined);

  const removeMember: GroupRepository['removeMember'] = (memberId) =>
    callRpc({
      supabaseService,
      name: GroupRpc.REMOVE_MEMBER,
      args: { p_member_id: memberId },
      schema: voidResponseSchema,
      serverErrors,
    }).map(() => undefined);

  return {
    create,
    preview,
    join,
    listMine,
    findDetails,
    regenerateInvitation,
    leave,
    removeMember,
  };
};
