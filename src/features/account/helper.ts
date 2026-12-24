import { FR } from '../../locales';
import { DomainErrorCode } from '@taftafgo/domain/types';

/** Why an action on the account failed. The user can only try again, now or once online. */
export const toAccountErrorMessage = (error: { code: string } | null): string | null => {
  if (error === null) {
    return null;
  }

  return error.code === DomainErrorCode.OFFLINE ? FR.account.offline : FR.account.unexpected;
};
