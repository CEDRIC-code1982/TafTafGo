import {
  toAuthSession,
  toOptionalAuthSession,
  translateAuthError,
  translateEmailCodeError,
} from './mappers';
import type { SupabaseService } from '../../infra/supabase';
import type { AuthRepository } from '@taftafgo/domain/types';

export interface AuthRepositoryParams {
  supabaseService: SupabaseService;
  /** Where the sign-in e-mail sends the user back, with the code to exchange. */
  redirectUrl: string;
}

/** Implements AuthRepository over the auth server of Supabase. */
export const createAuthRepository = (params: AuthRepositoryParams): AuthRepository => {
  const sendSignInLink: AuthRepository['sendSignInLink'] = (email) =>
    params.supabaseService.sendEmailLink(email, params.redirectUrl).mapErr(translateAuthError);

  const completeSignIn: AuthRepository['completeSignIn'] = (code) =>
    params.supabaseService.exchangeAuthCode(code).mapErr(translateAuthError).andThen(toAuthSession);

  const verifyEmailCode: AuthRepository['verifyEmailCode'] = (email, code) =>
    params.supabaseService
      .verifyEmailOtp(email, code)
      .mapErr(translateEmailCodeError)
      .andThen(toAuthSession);

  const verifyPassword: AuthRepository['verifyPassword'] = (email, password) =>
    params.supabaseService
      .signInWithPassword(email, password)
      .mapErr(translateAuthError)
      .andThen(toAuthSession);

  const getSession: AuthRepository['getSession'] = () =>
    params.supabaseService
      .getCurrentUser()
      .mapErr(translateAuthError)
      .andThen(toOptionalAuthSession);

  const signOut: AuthRepository['signOut'] = () =>
    params.supabaseService.signOut().mapErr(translateAuthError);

  return { sendSignInLink, completeSignIn, verifyEmailCode, verifyPassword, getSession, signOut };
};
