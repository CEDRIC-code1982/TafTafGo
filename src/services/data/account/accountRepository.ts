import { deletedAccountSchema, groupDeparturesSchema } from './apiSchemas';
import { toGroupDepartures } from './mappers';
import { ACCOUNT_SERVER_ERRORS, AccountRpc } from './tables';
import type { SupabaseService } from '../../infra/supabase';
import { callRpc } from '../shared/callRpc';
import type { AccountRepository } from '@taftafgo/domain/types';

export interface AccountRepositoryParams {
  supabaseService: SupabaseService;
}

/** Implements AccountRepository over the account functions of the server. */
export const createAccountRepository = (params: AccountRepositoryParams): AccountRepository => {
  const supabaseService = params.supabaseService;
  const serverErrors = ACCOUNT_SERVER_ERRORS;

  const previewDeletion: AccountRepository['previewDeletion'] = () =>
    callRpc({
      supabaseService,
      name: AccountRpc.PREVIEW_DELETION,
      schema: groupDeparturesSchema,
      serverErrors,
    }).andThen(toGroupDepartures);

  const deleteMine: AccountRepository['deleteMine'] = () =>
    callRpc({
      supabaseService,
      name: AccountRpc.DELETE_MINE,
      schema: deletedAccountSchema,
      serverErrors,
    }).map(() => undefined);

  return { previewDeletion, deleteMine };
};
