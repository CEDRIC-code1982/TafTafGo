import type { Result } from 'neverthrow';

import { BalanceDirection, type MonthBalance, type Transfer } from './types';
import { toMoney } from '../shared/money';
import type { DomainError } from '../shared/types';

const toDirection = (netCents: number): BalanceDirection => {
  if (netCents < 0) {
    return BalanceDirection.OWES;
  }
  if (netCents > 0) {
    return BalanceDirection.IS_OWED;
  }

  return BalanceDirection.EVEN;
};

/** Reads a signed balance, in cents: negative when the member owes money to the group. */
export const toMonthBalance = (netCents: number): Result<MonthBalance, DomainError> =>
  toMoney(Math.abs(netCents)).map((amountCents) => ({
    direction: toDirection(netCents),
    amountCents,
  }));

const isMine = (transfer: Transfer): boolean => transfer.debtor.isMe || transfer.creditor.isMe;

/** Puts the transfers I pay or receive first, each part keeping the order it was given in. */
export const sortMyTransfersFirst = (transfers: Transfer[]): Transfer[] => [
  ...transfers.filter((transfer) => isMine(transfer)),
  ...transfers.filter((transfer) => !isMine(transfer)),
];
