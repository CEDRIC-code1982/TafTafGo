import { z } from 'zod';

import { FR } from '../../../../locales';
import { AuthErrorCode, DomainErrorCode, type AuthError } from '@taftafgo/domain/types';

/** The sign-in form, checked when the field loses focus and on submit. */
export const SIGN_IN_FORM_SCHEMA = z.object({
  email: z.string().trim().min(1, FR.signIn.emailRequired).pipe(z.email(FR.signIn.emailInvalid)),
});

export type SignInForm = z.infer<typeof SIGN_IN_FORM_SCHEMA>;

/** The message under the field for an error that comes from the address itself. */
export const toEmailErrorMessage = (error: AuthError | null): string | undefined => {
  if (error?.code === AuthErrorCode.INVALID_EMAIL) {
    return FR.signIn.emailInvalid;
  }

  return undefined;
};

/** Why a code or a password did not sign in; only the refusal itself has its own message. */
const toSignInErrorMessage = (
  error: AuthError | null,
  refusalCode: AuthErrorCode,
  refusalMessage: string,
): string | undefined => {
  if (error === null) {
    return undefined;
  }
  if (error.code === refusalCode) {
    return refusalMessage;
  }
  if (error.code === AuthErrorCode.TOO_MANY_REQUESTS) {
    return FR.signIn.tooManyRequests;
  }
  if (error.code === DomainErrorCode.OFFLINE) {
    return FR.signIn.offline;
  }

  return FR.signIn.signInFailed;
};

/** The message under the code field for any reason the code did not sign in. */
export const toCodeErrorMessage = (error: AuthError | null): string | undefined =>
  toSignInErrorMessage(error, AuthErrorCode.INVALID_CODE, FR.signIn.codeInvalid);

/** The message under the password field for any reason the password did not sign in. */
export const toPasswordErrorMessage = (error: AuthError | null): string | undefined =>
  toSignInErrorMessage(error, AuthErrorCode.INVALID_PASSWORD, FR.signIn.passwordInvalid);

/** The message under the button for any other reason the code was not sent. */
export const toSendErrorMessage = (error: AuthError | null): string | undefined => {
  if (error === null || error.code === AuthErrorCode.INVALID_EMAIL) {
    return undefined;
  }
  if (error.code === AuthErrorCode.TOO_MANY_REQUESTS) {
    return FR.signIn.tooManyRequests;
  }
  if (error.code === DomainErrorCode.OFFLINE) {
    return FR.signIn.offline;
  }

  return FR.signIn.unexpected;
};
