import {
  mapScreenState,
  toScreenState,
  useAccountDeletionPreview,
  useDeleteAccount,
} from '../../../../../state';
import { toAccountErrorMessage } from '../../../helper';
import { toDeleteAccountContent } from '../helper';
import type { DeleteAccountViewModel } from '../types';

interface DeleteAccountViewModelParams {
  /** Called once the account is gone, even if the screen has been closed meanwhile. */
  onDeleted: () => void;
}

/** Prepares what deleting the account does in each group, and the deletion itself. */
export const useDeleteAccountViewModel = (
  params: DeleteAccountViewModelParams,
): DeleteAccountViewModel => {
  const preview = useAccountDeletionPreview();
  const deleteAccount = useDeleteAccount({ onDeleted: params.onDeleted });
  // Never empty: an account without a group can be deleted too.
  const state = toScreenState(preview, () => false);

  return {
    state: mapScreenState(state, toDeleteAccountContent),
    isDeleting: deleteAccount.isPending,
    error: toAccountErrorMessage(deleteAccount.error),
    onDelete: () => deleteAccount.mutate(),
  };
};
