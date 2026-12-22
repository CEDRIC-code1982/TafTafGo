/** Where opening a sign-in link stands. Once it succeeds, the app leaves this screen. */
export const SignInCallbackStatus = {
  PENDING: 'pending',
  /** The network failed: the same link can be tried again. */
  OFFLINE: 'offline',
  /** The link expired, was already used or was opened on another phone: a new one is needed. */
  INVALID_LINK: 'invalidLink',
  UNEXPECTED: 'unexpected',
} as const;
export type SignInCallbackStatus = (typeof SignInCallbackStatus)[keyof typeof SignInCallbackStatus];

/** What useSignInCallbackViewModel hands to SignInCallbackView. */
export interface SignInCallbackViewModel {
  status: SignInCallbackStatus;
  onRetry: () => void;
}
