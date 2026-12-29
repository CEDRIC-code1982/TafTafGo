/**
 * Where the sign-in stands: address being filled in, code being sent, code sent and awaited,
 * or code or password being checked.
 */
export const SignInStatus = {
  EDITING: 'editing',
  SENDING: 'sending',
  SENT: 'sent',
  VERIFYING: 'verifying',
} as const;
export type SignInStatus = (typeof SignInStatus)[keyof typeof SignInStatus];

/** What useSignInViewModel hands to SignInView: values ready to display and the user's actions. */
export interface SignInViewModel {
  status: SignInStatus;
  email: string;
  /** Says how to fix the address; shown under the field. */
  emailError?: string;
  /** Why the code could not be sent, when the address itself is not the cause. */
  sendError?: string;
  /** The code of the e-mail, as typed. */
  code: string;
  /** Digits the code has: the field takes no more. */
  codeLength: number;
  /** Why the code did not sign in; shown under the code field. */
  codeError?: string;
  /** The address is a demonstration account: it signs in with a password, no code is sent. */
  isPasswordRequired: boolean;
  password: string;
  /** Why the password did not sign in; shown under its field. */
  passwordError?: string;
  /** Set when the phone could not open the privacy policy; shown under its link. */
  privacyError?: string;
  onChangeEmail: (email: string) => void;
  onBlurEmail: () => void;
  onSubmit: () => void;
  onChangeCode: (code: string) => void;
  onVerify: () => void;
  onChangePassword: (password: string) => void;
  onVerifyPassword: () => void;
  /** Back to the form once a code is sent, e.g. to fix a typo or get a new code. */
  onChangeAddress: () => void;
  onOpenPrivacyPolicy: () => void;
}
