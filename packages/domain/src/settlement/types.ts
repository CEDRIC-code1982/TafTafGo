import type { ResultAsync } from 'neverthrow';

import type {
  DomainErrorCode,
  GroupId,
  LocalMonth,
  MemberId,
  Money,
  TransferId,
} from '../shared/types';

/** Which way a balance goes, seen by the signed-in member. */
export const BalanceDirection = {
  OWES: 'owes',
  IS_OWED: 'isOwed',
  EVEN: 'even',
} as const;
export type BalanceDirection = (typeof BalanceDirection)[keyof typeof BalanceDirection];

/** The balance of a member over a month: Money has no sign, the direction carries it. */
export interface MonthBalance {
  direction: BalanceDirection;
  /** Zero when the balance is even. */
  amountCents: Money;
}

/** A month of a group that is not closed yet: what I would owe if it closed today. */
export interface OpenMonth {
  groupId: GroupId;
  groupName: string;
  month: LocalMonth;
  /** False for a past month whose closing has not run yet. */
  isCurrent: boolean;
  /** Counts the validated trips only. */
  balance: MonthBalance;
  /** My validated trips of the month. */
  tripCount: number;
  /** My trips that already left and that their driver has not validated yet. */
  toValidateCount: number;
}

export const TransferStatus = {
  TO_PAY: 'toPay',
  /** The debtor says they paid; the creditor has not confirmed yet. */
  DECLARED: 'declared',
  CONFIRMED: 'confirmed',
} as const;
export type TransferStatus = (typeof TransferStatus)[keyof typeof TransferStatus];

export interface TransferParty {
  memberId: MemberId;
  /** Null once the account is deleted. */
  firstName: string | null;
  isMe: boolean;
}

/** What one member pays another to settle a closed month. The app moves no money itself. */
export interface Transfer {
  id: TransferId;
  debtor: TransferParty;
  creditor: TransferParty;
  amountCents: Money;
  status: TransferStatus;
}

/** A closed month of a group, with the transfers of the whole group. */
export interface ClosedMonth {
  groupId: GroupId;
  groupName: string;
  month: LocalMonth;
  /** Empty when nobody owed anything. */
  transfers: Transfer[];
}

export const SettlementErrorCode = {
  /** The creditor confirmed the payment: it can no longer change. */
  TRANSFER_CONFIRMED: 'transferConfirmed',
} as const;
export type SettlementErrorCode = (typeof SettlementErrorCode)[keyof typeof SettlementErrorCode];

export interface SettlementError {
  code: SettlementErrorCode | DomainErrorCode;
}

/** Port: the months of my groups and their payments, implemented by the data layer. */
export interface SettlementRepository {
  listOpenMonths: () => ResultAsync<OpenMonth[], SettlementError>;
  listClosedMonths: () => ResultAsync<ClosedMonth[], SettlementError>;
  declarePayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
  cancelPayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
  confirmPayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
  refusePayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
}

export interface SettlementServiceParams {
  settlementRepository: SettlementRepository;
}

export interface SettlementService {
  /** The months not closed yet, one or more per group. */
  listOpenMonths: () => ResultAsync<OpenMonth[], SettlementError>;
  /**
   * Every closed month with a transfer left to settle, plus the last closed month of each group.
   * In each month, my transfers come first.
   */
  listClosedMonths: () => ResultAsync<ClosedMonth[], SettlementError>;
  /** As the debtor: I paid. */
  declarePayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
  /** As the debtor: I take my declaration back, as long as it is not confirmed. */
  cancelPayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
  /** As the creditor: I received the money, declared or not. Final. */
  confirmPayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
  /** As the creditor: I received nothing, the transfer is to be paid again. */
  refusePayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
}
