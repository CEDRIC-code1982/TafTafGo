import { getMyProfileResponseSchema, setProfileResponseSchema } from './apiSchemas';
import { toProfile } from './mappers';
import { PROFILE_SERVER_ERRORS, ProfileRpc } from './tables';
import type { SupabaseService } from '../../infra/supabase';
import { callRpc } from '../shared/callRpc';
import type { ProfileRepository } from '@taftafgo/domain/types';

export interface ProfileRepositoryParams {
  supabaseService: SupabaseService;
}

/** Implements ProfileRepository over the profile functions of the server. */
export const createProfileRepository = (params: ProfileRepositoryParams): ProfileRepository => {
  const findMine: ProfileRepository['findMine'] = () =>
    callRpc({
      supabaseService: params.supabaseService,
      name: ProfileRpc.GET_MINE,
      schema: getMyProfileResponseSchema,
      serverErrors: PROFILE_SERVER_ERRORS,
    }).map(toProfile);

  const saveFirstName: ProfileRepository['saveFirstName'] = (firstName) =>
    callRpc({
      supabaseService: params.supabaseService,
      name: ProfileRpc.SET,
      args: { p_first_name: firstName },
      schema: setProfileResponseSchema,
      serverErrors: PROFILE_SERVER_ERRORS,
    }).map(() => undefined);

  return { findMine, saveFirstName };
};
