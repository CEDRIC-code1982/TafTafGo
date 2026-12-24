import type { AccountService, AccountServiceParams } from './types';

export const createAccountService = (params: AccountServiceParams): AccountService => {
  const previewDeletion: AccountService['previewDeletion'] = () =>
    params.accountRepository.previewDeletion();

  const deleteMyAccount: AccountService['deleteMyAccount'] = () =>
    params.accountRepository.deleteMine();

  return { previewDeletion, deleteMyAccount };
};
