import {
  AccountSetupStep,
  useAccountSetup,
  useSignOut,
  type AccountSetupError,
} from '../../../../../state';
import { ScreenStatus, type ScreenState } from '../../../../../types/screenState';
import type { AccountSetupViewModel } from '../types';
import { DomainErrorCode, type DomainError } from '@taftafgo/domain/types';

/** The error card tells offline apart from anything else, the only difference it shows. */
const toDomainError = (error: AccountSetupError): DomainError => {
  if (error.code === DomainErrorCode.OFFLINE) {
    return { code: DomainErrorCode.OFFLINE };
  }

  return { code: DomainErrorCode.UNEXPECTED };
};

/**
 * Logic of the screen shown while the account loads: a skeleton, or an error to retry when
 * nothing was ever loaded. Signing out stays possible, e.g. to use another address.
 */
export const useAccountSetupViewModel = (): AccountSetupViewModel => {
  const setup = useAccountSetup();
  const signOut = useSignOut();
  const state: ScreenState<null, DomainError> =
    setup.step === AccountSetupStep.ERROR
      ? {
          status: ScreenStatus.ERROR,
          error: toDomainError(setup.error),
          cache: null,
          retry: setup.retry,
        }
      : { status: ScreenStatus.LOADING };

  return {
    state,
    isSigningOut: signOut.isPending,
    onSignOut: () => signOut.mutate(),
  };
};
