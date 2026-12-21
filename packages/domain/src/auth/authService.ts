import { checkSignInCode, normalizeEmail } from './helper';
import type { AuthService, AuthServiceParams } from './types';

export const createAuthService = (params: AuthServiceParams): AuthService => {
  const requestSignInLink: AuthService['requestSignInLink'] = (email) =>
    normalizeEmail(email).asyncAndThen((address) => params.authRepository.sendSignInLink(address));

  const completeSignIn: AuthService['completeSignIn'] = (code) =>
    checkSignInCode(code).asyncAndThen((signInCode) =>
      params.authRepository.completeSignIn(signInCode),
    );

  const getSession: AuthService['getSession'] = () => params.authRepository.getSession();

  const signOut: AuthService['signOut'] = () => params.authRepository.signOut();

  return { requestSignInLink, completeSignIn, getSession, signOut };
};
