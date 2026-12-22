import { err, ok, type Result } from 'neverthrow';

import { AUTH_SERVER_ERRORS, EMAIL_CODE_SERVER_ERRORS } from './tables';
import { SupabaseErrorKind, type SupabaseError, type SupabaseUser } from '../../infra/supabase';
import {
  DomainErrorCode,
  toUserId,
  type AuthError,
  type AuthSession,
} from '@taftafgo/domain/types';

export const translateAuthError = (error: SupabaseError): AuthError => {
  if (error.kind === SupabaseErrorKind.NETWORK) {
    return { code: DomainErrorCode.OFFLINE };
  }

  return { code: AUTH_SERVER_ERRORS.get(error.code ?? '') ?? DomainErrorCode.UNEXPECTED };
};

export const translateEmailCodeError = (error: SupabaseError): AuthError => {
  const code = EMAIL_CODE_SERVER_ERRORS.get(error.code ?? '');
  if (error.kind === SupabaseErrorKind.DATABASE && code !== undefined) {
    return { code };
  }

  return translateAuthError(error);
};

/** Accounts are created by e-mail: one without an address or a valid id is a server bug. */
export const toAuthSession = (user: SupabaseUser): Result<AuthSession, AuthError> => {
  if (user.email === undefined) {
    return err({ code: DomainErrorCode.UNEXPECTED });
  }
  const email = user.email;

  return toUserId(user.id)
    .map((userId) => ({ userId, email }))
    .mapErr((): AuthError => ({ code: DomainErrorCode.UNEXPECTED }));
};

export const toOptionalAuthSession = (
  user: SupabaseUser | null,
): Result<AuthSession | null, AuthError> => {
  if (user === null) {
    return ok(null);
  }

  return toAuthSession(user);
};
