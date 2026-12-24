import { TransferStatus, type ClosedMonth, type Transfer } from '@taftafgo/domain/types';

/** The transfer waits for the user: they have to pay it, or to say whether they received it. */
const isWaitingForMe = (transfer: Transfer): boolean =>
  (transfer.debtor.isMe && transfer.status === TransferStatus.TO_PAY) ||
  (transfer.creditor.isMe && transfer.status === TransferStatus.DECLARED);

/** How many transfers of these months wait for the user. */
export const countPaymentsToHandle = (months: readonly ClosedMonth[]): number =>
  months.flatMap((month) => month.transfers).filter(isWaitingForMe).length;
