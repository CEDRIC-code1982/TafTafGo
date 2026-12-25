export interface MyAccountViewModel {
  /** The address the user signs in with. */
  email: string;
  isSigningOut: boolean;
  /** Why the last action failed (signing out, opening the privacy policy), or null. */
  error: string | null;
  onSignOut: () => void;
  onOpenPrivacyPolicy: () => void;
}
