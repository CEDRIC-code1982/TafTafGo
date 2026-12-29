import { Result } from 'neverthrow';

import { checkEmailCode, checkPassword, checkSignInCode, normalizeEmail } from './helper';
import type { AuthService, AuthServiceParams } from './types';

export const createAuthService = (params: AuthServiceParams): AuthService => {
  const requestSignInLink: AuthService['requestSignInLink'] = (email) =>
    normalizeEmail(email).asyncAndThen((address) => params.authRepository.sendSignInLink(address));

  const completeSignIn: AuthService['completeSignIn'] = (code) =>
    checkSignInCode(code).asyncAndThen((signInCode) =>
      params.authRepository.completeSignIn(signInCode),
    );

  // The address is normalized the same way as when the code was asked for: the server looks
  // the code up by address.
  const signInWithEmailCode: AuthService['signInWithEmailCode'] = (email, code) =>
    Result.combine([normalizeEmail(email), checkEmailCode(code)]).asyncAndThen(
      ([address, emailCode]) => params.authRepository.verifyEmailCode(address, emailCode),
    );

  const signInWithPassword: AuthService['signInWithPassword'] = (email, password) =>
    Result.combine([normalizeEmail(email), checkPassword(password)]).asyncAndThen(
      ([address, checkedPassword]) =>
        params.authRepository.verifyPassword(address, checkedPassword),
    );

  const getSession: AuthService['getSession'] = () => params.authRepository.getSession();

  const signOut: AuthService['signOut'] = () => params.authRepository.signOut();

  return {
    requestSignInLink,
    completeSignIn,
    signInWithEmailCode,
    signInWithPassword,
    getSession,
    signOut,
  };
};
