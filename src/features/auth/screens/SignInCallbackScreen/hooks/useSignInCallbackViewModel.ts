import { useEffect, useRef } from 'react';

import { useCompleteSignIn } from '../../../../../state';
import { SignInCallbackStatus, type SignInCallbackViewModel } from '../types';
import { AuthErrorCode, DomainErrorCode, type AuthError } from '@taftafgo/domain/types';

const toStatus = (error: AuthError | null): SignInCallbackStatus => {
  if (error === null) {
    return SignInCallbackStatus.PENDING;
  }
  if (error.code === DomainErrorCode.OFFLINE) {
    return SignInCallbackStatus.OFFLINE;
  }
  if (error.code === AuthErrorCode.INVALID_LINK) {
    return SignInCallbackStatus.INVALID_LINK;
  }

  return SignInCallbackStatus.UNEXPECTED;
};

/**
 * Logic of the screen a sign-in link opens: signs in with the code the link carries, once. A link
 * without code (the server sends an error instead once the link expired) reads as an invalid link.
 */
export const useSignInCallbackViewModel = (code: string | undefined): SignInCallbackViewModel => {
  const completeSignIn = useCompleteSignIn();
  const mutate = completeSignIn.mutate;
  // A code is good for one exchange: a second call, e.g. from a double-run effect in
  // development, would fail and show an error over a sign-in that worked.
  const exchangedCode = useRef<string | null>(null);
  const signInCode = code ?? '';

  useEffect(() => {
    if (exchangedCode.current === signInCode) {
      return;
    }
    exchangedCode.current = signInCode;
    mutate(signInCode);
  }, [mutate, signInCode]);

  return {
    status: toStatus(completeSignIn.error),
    onRetry: () => mutate(signInCode),
  };
};
