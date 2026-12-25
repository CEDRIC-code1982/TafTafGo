import { PRIVACY_POLICY_URL } from '../../../../../core/webPages';
import { useWebPage } from '../../../../../hooks';
import { FR } from '../../../../../locales';
import { useSession, useSignOut } from '../../../../../state';
import { toAccountErrorMessage } from '../../../helper';
import type { MyAccountViewModel } from '../types';

/** Prepares « Mon compte »: the address of the account, signing out, and the privacy policy. */
export const useMyAccountViewModel = (): MyAccountViewModel => {
  const session = useSession();
  const signOut = useSignOut();
  const privacyPolicy = useWebPage(PRIVACY_POLICY_URL);
  const privacyError = privacyPolicy.hasFailed ? FR.privacy.openFailed : null;

  const handleOpenPrivacyPolicy = () => {
    // The screen has one error banner: the failure of a past sign-out would hide this one.
    if (signOut.isError) {
      signOut.reset();
    }
    privacyPolicy.onOpen();
  };

  return {
    email: session.data?.email ?? '',
    isSigningOut: signOut.isPending,
    error: toAccountErrorMessage(signOut.error) ?? privacyError,
    onSignOut: () => signOut.mutate(),
    onOpenPrivacyPolicy: handleOpenPrivacyPolicy,
  };
};
