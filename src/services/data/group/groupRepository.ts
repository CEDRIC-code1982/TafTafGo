import { err, ok, type Result, type ResultAsync } from 'neverthrow';
import type { z } from 'zod';

import {
  createGroupResponseSchema,
  joinGroupResponseSchema,
  previewGroupResponseSchema,
} from './apiSchemas';
import { toCreatedGroup, toGroupPreview, toJoinedGroupId } from './mappers';
import { GROUP_SERVER_ERRORS, GroupRpc } from './tables';
import type { SupabaseService } from '../../infra/supabase';
import { translateError } from '../shared/translateError';
import { DomainErrorCode, type GroupError, type GroupRepository } from '@taftafgo/domain/types';

export interface GroupRepositoryParams {
  supabaseService: SupabaseService;
}

/** Implements GroupRepository over the group functions of the server. */
export const createGroupRepository = (params: GroupRepositoryParams): GroupRepository => {
  /** Calls a function, translates its error and checks the shape of its answer. */
  const callRpc = <S extends z.ZodType>(
    name: GroupRpc,
    args: Record<string, unknown>,
    schema: S,
  ): ResultAsync<z.infer<S>, GroupError> =>
    params.supabaseService
      .callRpc(name, args)
      .mapErr((error): GroupError => translateError(error, GROUP_SERVER_ERRORS))
      .andThen((data): Result<z.infer<S>, GroupError> => {
        const parsed = schema.safeParse(data);
        if (!parsed.success) {
          return err({ code: DomainErrorCode.UNEXPECTED });
        }

        return ok(parsed.data);
      });

  const create: GroupRepository['create'] = (name, expiresInDays) =>
    callRpc(
      GroupRpc.CREATE,
      { p_name: name, p_expires_in_days: expiresInDays },
      createGroupResponseSchema,
    ).andThen(([row]) => toCreatedGroup(row));

  const preview: GroupRepository['preview'] = (code, deviceId) =>
    callRpc(
      GroupRpc.PREVIEW,
      { p_code: code, p_device_id: deviceId },
      previewGroupResponseSchema,
    ).andThen(([row]) => toGroupPreview(row));

  const join: GroupRepository['join'] = (code, deviceId) =>
    callRpc(
      GroupRpc.JOIN,
      { p_code: code, p_device_id: deviceId },
      joinGroupResponseSchema,
    ).andThen(([row]) => toJoinedGroupId(row));

  return { create, preview, join };
};
