import { err, ok, type Result } from 'neverthrow';

import { AuthErrorCode, EMAIL_CODE_LENGTH, MAX_EMAIL_LENGTH, type AuthError } from './types';

// Something, an @, a domain with a dot, no space: enough to catch a typo. The server is the one
// that tells whether the address exists, by delivering the link or not.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_CODE_PATTERN = new RegExp(`^\\d{${EMAIL_CODE_LENGTH}}$`);
const WHITESPACE_PATTERN = /\s/g;
// The accounts the store reviewers sign in with (supabase/demo/load_demo_data.sql). Public on
// purpose: only the password, which never enters the repository, opens them.
const DEMONSTRATION_EMAILS: ReadonlySet<string> = new Set([
  'taftafgo.app+alix@gmail.com',
  'taftafgo.app+charlie@gmail.com',
]);

/** Trims and lower-cases an e-mail address, so that one person always gets the same account. */
export const normalizeEmail = (email: string): Result<string, AuthError> => {
  const normalized = email.trim().toLowerCase();
  if (normalized.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(normalized)) {
    return err({ code: AuthErrorCode.INVALID_EMAIL });
  }

  return ok(normalized);
};

/** Whether the address is a demonstration account, which signs in with a password. */
export const isDemonstrationEmail = (email: string): boolean =>
  normalizeEmail(email)
    .map((address) => DEMONSTRATION_EMAILS.has(address))
    .unwrapOr(false);

/** The password without the spaces a copy and paste may bring; an empty one spares a request. */
export const checkPassword = (password: string): Result<string, AuthError> => {
  const trimmed = password.trim();
  if (trimmed.length === 0) {
    return err({ code: AuthErrorCode.INVALID_PASSWORD });
  }

  return ok(trimmed);
};

/**
 * The code of the sign-in e-mail, without the spaces a copy and paste may bring. A code of the
 * wrong length or with a letter is refused before any request, which spares an attempt.
 */
export const checkEmailCode = (code: string): Result<string, AuthError> => {
  const digits = code.replace(WHITESPACE_PATTERN, '');
  if (!EMAIL_CODE_PATTERN.test(digits)) {
    return err({ code: AuthErrorCode.INVALID_CODE });
  }

  return ok(digits);
};

/** A link opened without its code (cut, or carrying an error) cannot sign anybody in. */
export const checkSignInCode = (code: string): Result<string, AuthError> => {
  const trimmed = code.trim();
  if (trimmed.length === 0) {
    return err({ code: AuthErrorCode.INVALID_LINK });
  }

  return ok(trimmed);
};
