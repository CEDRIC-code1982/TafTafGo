/** Where the sign-in form stands: being filled in, sending the link, or link sent. */
export const SignInStatus = {
  EDITING: 'editing',
  SENDING: 'sending',
  SENT: 'sent',
} as const;
export type SignInStatus = (typeof SignInStatus)[keyof typeof SignInStatus];

/** What useSignInViewModel hands to SignInView: values ready to display and the user's actions. */
export interface SignInViewModel {
  status: SignInStatus;
  email: string;
  /** Says how to fix the address; shown under the field. */
  emailError?: string;
  /** Why the link could not be sent, when the address itself is not the cause. */
  sendError?: string;
  onChangeEmail: (email: string) => void;
  onBlurEmail: () => void;
  onSubmit: () => void;
  /** Back to the form once a link is sent, e.g. to fix a typo in the address. */
  onChangeAddress: () => void;
}
