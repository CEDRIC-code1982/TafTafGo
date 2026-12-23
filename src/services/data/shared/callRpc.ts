import { err, ok, type Result, type ResultAsync } from 'neverthrow';
import type { z } from 'zod';

import { translateError } from './translateError';
import type { SupabaseService } from '../../infra/supabase';
import { DomainErrorCode } from '@taftafgo/domain/types';

export interface RpcCall<S extends z.ZodType, C extends string> {
  supabaseService: SupabaseService;
  name: string;
  args?: Record<string, unknown>;
  schema: S;
  /** Codes the function raises, as domain codes, on top of the common ones. */
  serverErrors?: ReadonlyMap<string, C>;
}

/**
 * Calls a server function, translates its error and checks the shape of its
 * answer: an answer that does not match the schema is unexpected.
 */
export const callRpc = <S extends z.ZodType, C extends string>(
  call: RpcCall<S, C>,
): ResultAsync<z.infer<S>, { code: C | DomainErrorCode }> =>
  call.supabaseService
    .callRpc(call.name, call.args ?? {})
    .mapErr((error) => translateError(error, call.serverErrors))
    .andThen((data): Result<z.infer<S>, { code: C | DomainErrorCode }> => {
      const parsed = call.schema.safeParse(data);
      if (!parsed.success) {
        return err({ code: DomainErrorCode.UNEXPECTED });
      }

      return ok(parsed.data);
    });
