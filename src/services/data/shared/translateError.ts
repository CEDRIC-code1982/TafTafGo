import { SupabaseErrorKind, type SupabaseError } from '../../infra/supabase';
import { DomainErrorCode } from '@taftafgo/domain/types';

// SQLSTATE of an exception raised by a function with a plain `raise exception`.
const RAISED_EXCEPTION_CODE = 'P0001';
// SQLSTATE of an access refused by a grant or a row level security policy.
const INSUFFICIENT_PRIVILEGE_CODE = '42501';

/** Codes raised by the server functions, whatever the domain. */
const COMMON_SERVER_ERRORS: ReadonlyMap<string, DomainErrorCode> = new Map([
  ['NOT_AUTHENTICATED', DomainErrorCode.NOT_AUTHENTICATED],
  ['NOT_ADMIN', DomainErrorCode.FORBIDDEN],
  ['GROUP_FULL', DomainErrorCode.GROUP_FULL],
  ['TRIP_FULL', DomainErrorCode.TRIP_FULL],
]);

/**
 * Turns a Supabase error into a domain error. A function raises its code as the
 * exception message: each domain passes the codes it knows, on top of the
 * common ones. Anything else is unexpected: the screen shows a generic message.
 */
export const translateError = <C extends string>(
  error: SupabaseError,
  serverErrors: ReadonlyMap<string, C> = new Map(),
): { code: C | DomainErrorCode } => {
  if (error.kind === SupabaseErrorKind.NETWORK) {
    return { code: DomainErrorCode.OFFLINE };
  }
  if (error.code === INSUFFICIENT_PRIVILEGE_CODE) {
    return { code: DomainErrorCode.FORBIDDEN };
  }
  if (error.code === RAISED_EXCEPTION_CODE) {
    const code = serverErrors.get(error.message) ?? COMMON_SERVER_ERRORS.get(error.message);
    if (code !== undefined) {
      return { code };
    }
  }

  return { code: DomainErrorCode.UNEXPECTED };
};
