import type { ResultAsync } from 'neverthrow';

import type {
  DomainErrorCode,
  GroupId,
  LocalDate,
  LocalMonth,
  MemberId,
  Money,
  TransferId,
  TripId,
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

/** A closed month of a group in its history: what it was for me, and the transfers of the group. */
export interface PastMonth {
  month: LocalMonth;
  /** Mine, as booked at the closing. */
  balance: MonthBalance;
  /** My validated trips of the month. */
  tripCount: number;
  /** Empty when nobody owed anything. */
  transfers: Transfer[];
}

/** A validated trip I took part in, and what it changes in my balance. */
export interface MonthTrip {
  tripId: TripId;
  date: LocalDate;
  /** True when I drove. */
  isDriver: boolean;
  /** Null once the account is deleted. */
  driverFirstName: string | null;
  /** The passengers who rode, whoever drove; null for a deleted account. */
  passengerFirstNames: (string | null)[];
  priceCents: Money;
  /** The passengers who rode plus the driver: the price is shared between them all. */
  participantCount: number;
  /** My share when I rode, the shares of my passengers when I drove. */
  balance: MonthBalance;
  /** The closed month the trip belongs to, when it was validated too late to count there. */
  concernedMonth: LocalMonth | null;
}

/** My trips that count in a month of a group, and what they add up to. */
export interface MonthTrips {
  balance: MonthBalance;
  /** What I owe for the trips I rode in. */
  passengerCents: Money;
  passengerTripCount: number;
  /** What my passengers owe me for the trips I drove. */
  driverCents: Money;
  driverTripCount: number;
  /** Newest first. */
  trips: MonthTrip[];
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
  listPastMonths: (groupId: GroupId) => ResultAsync<PastMonth[], SettlementError>;
  getMonthTrips: (groupId: GroupId, month: LocalMonth) => ResultAsync<MonthTrips, SettlementError>;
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
  /**
   * Every closed month of a group since I first joined it, newest first, settled or not.
   * In each month, my transfers come first.
   */
  listPastMonths: (groupId: GroupId) => ResultAsync<PastMonth[], SettlementError>;
  /** My own validated trips of a month, open or closed, with the amounts the server booked. */
  getMonthTrips: (groupId: GroupId, month: LocalMonth) => ResultAsync<MonthTrips, SettlementError>;
  /** As the debtor: I paid. */
  declarePayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
  /** As the debtor: I take my declaration back, as long as it is not confirmed. */
  cancelPayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
  /** As the creditor: I received the money, declared or not. Final. */
  confirmPayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
  /** As the creditor: I received nothing, the transfer is to be paid again. */
  refusePayment: (transferId: TransferId) => ResultAsync<void, SettlementError>;
}
