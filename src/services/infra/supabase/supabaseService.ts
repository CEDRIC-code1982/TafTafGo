import { createClient } from '@supabase/supabase-js';
import { ResultAsync, errAsync, okAsync } from 'neverthrow';

import {
  SupabaseErrorKind,
  type SupabaseError,
  type SupabaseService,
  type SupabaseServiceParams,
} from './types';

// PostgREST reports a request that never reached the server with status 0.
const NO_RESPONSE_STATUS = 0;

/**
 * The only module of the app that imports @supabase/*. Sessions are not kept
 * yet: signing in comes with its own pull request, which plugs in a secure
 * storage for them.
 */
export const createSupabaseService = (params: SupabaseServiceParams): SupabaseService => {
  const client = createClient(params.url, params.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const callRpc: SupabaseService['callRpc'] = (name, args) =>
    ResultAsync.fromPromise(Promise.resolve(client.rpc(name, args)), (cause): SupabaseError => ({
      kind: SupabaseErrorKind.NETWORK,
      message: String(cause),
    })).andThen((response) => {
      if (response.error !== null) {
        const kind =
          response.status === NO_RESPONSE_STATUS
            ? SupabaseErrorKind.NETWORK
            : SupabaseErrorKind.DATABASE;

        return errAsync<unknown, SupabaseError>({
          kind,
          code: response.error.code,
          message: response.error.message,
        });
      }

      return okAsync<unknown, SupabaseError>(response.data);
    });

  return { callRpc };
};
