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
  /** Past this time the call fails as offline; without it, the call waits for its answer. */
  maxDurationMs?: number;
}

const sendCall = <S extends z.ZodType, C extends string>(call: RpcCall<S, C>) => {
  const args = call.args ?? {};
  if (call.maxDurationMs === undefined) {
    return call.supabaseService.callRpc(call.name, args);
  }

  return call.supabaseService.callRpc(call.name, args, { maxDurationMs: call.maxDurationMs });
};

/**
 * Calls a server function, translates its error and checks the shape of its
 * answer: an answer that does not match the schema is unexpected.
 */
export const callRpc = <S extends z.ZodType, C extends string>(
  call: RpcCall<S, C>,
): ResultAsync<z.infer<S>, { code: C | DomainErrorCode }> =>
  sendCall(call)
    .mapErr((error) => translateError(error, call.serverErrors))
    .andThen((data): Result<z.infer<S>, { code: C | DomainErrorCode }> => {
      const parsed = call.schema.safeParse(data);
      if (!parsed.success) {
        return err({ code: DomainErrorCode.UNEXPECTED });
      }

      return ok(parsed.data);
    });
