import { useSession, useSignOut } from '../../../../../state';
import { toAccountErrorMessage } from '../../../helper';
import type { MyAccountViewModel } from '../types';

/** Prepares « Mon compte »: the address of the account, and signing out. */
export const useMyAccountViewModel = (): MyAccountViewModel => {
  const session = useSession();
  const signOut = useSignOut();

  return {
    email: session.data?.email ?? '',
    isSigningOut: signOut.isPending,
    error: toAccountErrorMessage(signOut.error),
    onSignOut: () => signOut.mutate(),
  };
};
