import type { SupabaseService } from '@/services/infra/supabase';

/** A Supabase service whose every method is a mock without implementation. */
export const createFakeSupabaseService = (): jest.Mocked<SupabaseService> => ({
  callRpc: jest.fn<
    ReturnType<SupabaseService['callRpc']>,
    Parameters<SupabaseService['callRpc']>
  >(),
  sendEmailLink: jest.fn<
    ReturnType<SupabaseService['sendEmailLink']>,
    Parameters<SupabaseService['sendEmailLink']>
  >(),
  exchangeAuthCode: jest.fn<
    ReturnType<SupabaseService['exchangeAuthCode']>,
    Parameters<SupabaseService['exchangeAuthCode']>
  >(),
  verifyEmailOtp: jest.fn<
    ReturnType<SupabaseService['verifyEmailOtp']>,
    Parameters<SupabaseService['verifyEmailOtp']>
  >(),
  signInWithPassword: jest.fn<
    ReturnType<SupabaseService['signInWithPassword']>,
    Parameters<SupabaseService['signInWithPassword']>
  >(),
  getCurrentUser: jest.fn<
    ReturnType<SupabaseService['getCurrentUser']>,
    Parameters<SupabaseService['getCurrentUser']>
  >(),
  signOut: jest.fn<
    ReturnType<SupabaseService['signOut']>,
    Parameters<SupabaseService['signOut']>
  >(),
});
