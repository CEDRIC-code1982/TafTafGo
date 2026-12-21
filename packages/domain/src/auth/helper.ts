import { err, ok, type Result } from 'neverthrow';

import { AuthErrorCode, MAX_EMAIL_LENGTH, type AuthError } from './types';

// Something, an @, a domain with a dot, no space: enough to catch a typo. The server is the one
// that tells whether the address exists, by delivering the link or not.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trims and lower-cases an e-mail address, so that one person always gets the same account. */
export const normalizeEmail = (email: string): Result<string, AuthError> => {
  const normalized = email.trim().toLowerCase();
  if (normalized.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(normalized)) {
    return err({ code: AuthErrorCode.INVALID_EMAIL });
  }

  return ok(normalized);
};

/** A link opened without its code (cut, or carrying an error) cannot sign anybody in. */
export const checkSignInCode = (code: string): Result<string, AuthError> => {
  const trimmed = code.trim();
  if (trimmed.length === 0) {
    return err({ code: AuthErrorCode.INVALID_LINK });
  }

  return ok(trimmed);
};
