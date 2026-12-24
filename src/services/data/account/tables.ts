import { DomainErrorCode } from '@taftafgo/domain/types';

/** Server functions of the account. */
export const AccountRpc = {
  PREVIEW_DELETION: 'preview_account_deletion',
  DELETE_MINE: 'delete_my_account',
} as const;
export type AccountRpc = (typeof AccountRpc)[keyof typeof AccountRpc];

/** Exceptions the account functions raise, as domain codes. */
export const ACCOUNT_SERVER_ERRORS: ReadonlyMap<string, DomainErrorCode> = new Map([
  ['NOT_AUTHENTICATED', DomainErrorCode.NOT_AUTHENTICATED],
]);
