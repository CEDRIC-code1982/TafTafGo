import type { ResultAsync } from 'neverthrow';

import type { SettlementRepository } from '../settlement/types';
import type {
  Clock,
  DomainErrorCode,
  Entitlements,
  GroupId,
  LocalDate,
  LocalMonth,
  Money,
} from '../shared/types';

/** The most characters the name of the employee, or of their employer, may have. */
export const MAX_STATEMENT_NAME_LENGTH = 100;

/** A validated trip on a statement: it names no colleague. */
export interface StatementLine {
  date: LocalDate;
  /** True when the employee drove. */
  isDriver: boolean;
  /** The employee's share when they rode, the shares of their passengers when they drove. */
  amountCents: Money;
  /** The earlier month the trip belongs to, when it was validated too late to count there. */
  concernedMonth: LocalMonth | null;
}

/**
 * The carpool trips of an employee over a closed month, for their employer. It holds neither the
 * name of the group nor the name of a colleague.
 */
export interface MonthlyStatement {
  month: LocalMonth;
  employeeName: string;
  employerName: string;
  createdOn: LocalDate;
  /** Distinct days: two trips on the same day count once. */
  carpoolDayCount: number;
  /** Oldest first, never empty. */
  lines: StatementLine[];
  passengerTripCount: number;
  /** What the employee owes for the trips they rode in. */
  passengerCents: Money;
  driverTripCount: number;
  /** What the passengers of the employee owe them for the trips they drove. */
  driverCents: Money;
}

export const StatementErrorCode = {
  /** A name is empty, or longer than MAX_STATEMENT_NAME_LENGTH. */
  INVALID_NAME: 'invalidName',
  /** The month can still change: it has no statement yet. */
  MONTH_NOT_CLOSED: 'monthNotClosed',
  /** The employee has no validated trip in the month. */
  EMPTY_MONTH: 'emptyMonth',
  /** This phone cannot share a file. */
  SHARING_UNAVAILABLE: 'sharingUnavailable',
} as const;
export type StatementErrorCode = (typeof StatementErrorCode)[keyof typeof StatementErrorCode];

export interface StatementError {
  code: StatementErrorCode | DomainErrorCode;
}

/** Port: turns a statement into a document on this phone, implemented by the data layer. */
export interface StatementPublisher {
  /**
   * Creates the PDF and offers to share it. Closing the share sheet without sharing is a success
   * too: the phone does not tell one from the other. Fails while another statement is being
   * published.
   */
  publish: (statement: MonthlyStatement) => ResultAsync<void, StatementError>;
  /** Deletes the statements left on the phone; a success when there is none. */
  deleteStatements: () => ResultAsync<void, StatementError>;
}

export interface StatementRequest {
  groupId: GroupId;
  month: LocalMonth;
  employeeName: string;
  employerName: string;
  /** The IANA time zone of the phone, where the employee signs: it dates the statement. */
  timeZone: string;
}

export interface StatementServiceParams {
  clock: Clock;
  entitlements: Entitlements;
  settlementRepository: SettlementRepository;
  statementPublisher: StatementPublisher;
}

export interface StatementService {
  /** Whether the group may use statements and the month is closed. */
  canCreateStatement: (groupId: GroupId, month: LocalMonth) => ResultAsync<boolean, StatementError>;
  /** Reads the month again on the server, then creates its statement and offers to share it. */
  createStatement: (request: StatementRequest) => ResultAsync<void, StatementError>;
  /** Deletes the statements an earlier share left on the phone. */
  deleteStatements: () => ResultAsync<void, StatementError>;
}
