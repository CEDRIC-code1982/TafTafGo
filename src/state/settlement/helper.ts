import { TransferStatus, type ClosedMonth, type Transfer } from '@taftafgo/domain/types';

/**
 * The transfer waits for the user: they have to pay it, to say whether they received it, or to
 * close it when the account that owed it is deleted (no first name left), paid or not.
 */
const isWaitingForMe = (transfer: Transfer): boolean => {
  if (transfer.status === TransferStatus.TO_PAY) {
    return transfer.debtor.isMe || (transfer.creditor.isMe && transfer.debtor.firstName === null);
  }

  return transfer.creditor.isMe && transfer.status === TransferStatus.DECLARED;
};

/** How many transfers of these months wait for the user. */
export const countPaymentsToHandle = (months: readonly ClosedMonth[]): number =>
  months.flatMap((month) => month.transfers).filter(isWaitingForMe).length;
