import { errAsync, okAsync } from 'neverthrow';

import { createAccountService } from '../../src/account/accountService';
import type { AccountRepository } from '../../src/account/types';
import { DomainErrorCode } from '../../src/shared/types';

const createFakeRepository = (): jest.Mocked<AccountRepository> => ({
  previewDeletion: jest.fn<
    ReturnType<AccountRepository['previewDeletion']>,
    Parameters<AccountRepository['previewDeletion']>
  >(() => okAsync([])),
  deleteMine: jest.fn<
    ReturnType<AccountRepository['deleteMine']>,
    Parameters<AccountRepository['deleteMine']>
  >(() => okAsync(undefined)),
});

describe('accountService', () => {
  it('gives what the deletion does in each group, without deleting anything', async () => {
    const accountRepository = createFakeRepository();
    const service = createAccountService({ accountRepository });

    const result = await service.previewDeletion();

    expect(result._unsafeUnwrap()).toEqual([]);
    expect(accountRepository.deleteMine).not.toHaveBeenCalled();
  });

  it('deletes the account', async () => {
    const accountRepository = createFakeRepository();
    const service = createAccountService({ accountRepository });

    const result = await service.deleteMyAccount();

    expect(result.isOk()).toBe(true);
    expect(accountRepository.deleteMine).toHaveBeenCalledTimes(1);
  });

  it('gives the error of the server when the account is not deleted', async () => {
    const accountRepository = createFakeRepository();
    accountRepository.deleteMine.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));
    const service = createAccountService({ accountRepository });

    const result = await service.deleteMyAccount();

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.OFFLINE });
  });
});
