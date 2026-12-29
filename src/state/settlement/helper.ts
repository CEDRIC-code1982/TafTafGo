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

/** The user owes money in these months, and has not said yet that they paid it. */
export const hasPaymentToMake = (months: readonly ClosedMonth[]): boolean =>
  months
    .flatMap((month) => month.transfers)
    .some((transfer) => transfer.status === TransferStatus.TO_PAY && transfer.debtor.isMe);

/** How many transfers of these months wait for the user. */
export const countPaymentsToHandle = (months: readonly ClosedMonth[]): number =>
  months.flatMap((month) => month.transfers).filter(isWaitingForMe).length;
