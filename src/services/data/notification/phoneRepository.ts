import { phoneAnswerSchema } from './apiSchemas';
import { NotificationRpc, PHONE_SERVER_ERRORS, type PhonePlatform } from './tables';
import type { SupabaseService } from '../../infra/supabase';
import { callRpc } from '../shared/callRpc';
import type { PhoneRepository } from '@taftafgo/domain/types';

export interface PhoneRepositoryParams {
  /** The platform of this phone. */
  platform: PhonePlatform;
  supabaseService: SupabaseService;
}

/**
 * Android never gives up on a request without an answer, and every later registration or removal
 * waits for this one.
 */
const MAX_CALL_DURATION_MS = 15000;

/** Implements PhoneRepository over the phone functions of the server. */
export const createPhoneRepository = (params: PhoneRepositoryParams): PhoneRepository => {
  const supabaseService = params.supabaseService;
  const serverErrors = PHONE_SERVER_ERRORS;

  const register: PhoneRepository['register'] = (address) =>
    callRpc({
      supabaseService,
      name: NotificationRpc.REGISTER_PHONE,
      args: { p_push_token: address, p_platform: params.platform },
      schema: phoneAnswerSchema,
      serverErrors,
      maxDurationMs: MAX_CALL_DURATION_MS,
    }).map(() => undefined);

  const unregister: PhoneRepository['unregister'] = (address) =>
    callRpc({
      supabaseService,
      name: NotificationRpc.UNREGISTER_PHONE,
      args: { p_push_token: address },
      schema: phoneAnswerSchema,
      serverErrors,
      maxDurationMs: MAX_CALL_DURATION_MS,
    }).map(() => undefined);

  return { register, unregister };
};
