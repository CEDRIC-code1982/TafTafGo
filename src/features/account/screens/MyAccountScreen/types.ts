export interface MyAccountViewModel {
  /** The address the user signs in with. */
  email: string;
  isSigningOut: boolean;
  /** Why the last sign-out failed, or null. */
  error: string | null;
  onSignOut: () => void;
}
