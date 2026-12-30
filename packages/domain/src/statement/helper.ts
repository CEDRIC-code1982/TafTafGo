import { err, ok, type Result } from 'neverthrow';

import {
  MAX_STATEMENT_NAME_LENGTH,
  StatementErrorCode,
  type MonthlyStatement,
  type StatementError,
  type StatementLine,
} from './types';
import {
  BalanceDirection,
  SettlementErrorCode,
  type MonthTrip,
  type MonthTrips,
  type SettlementError,
} from '../settlement/types';
import { compareLocalDates } from '../shared/localDate';
import { DomainErrorCode } from '../shared/types';

const WHITESPACES = /\s+/g;

/**
 * Trims a name and leaves one space between its words, then checks its length in characters (code
 * points), as for a first name.
 */
export const normalizeStatementName = (name: string): Result<string, StatementError> => {
  const normalizedName = name.trim().replace(WHITESPACES, ' ');
  const length = Array.from(normalizedName).length;
  if (length === 0 || length > MAX_STATEMENT_NAME_LENGTH) {
    return err({ code: StatementErrorCode.INVALID_NAME });
  }

  return ok(normalizedName);
};

/** Reading a month never confirms a payment: that code would be a bug, not a reason to show. */
export const toStatementError = (error: SettlementError): StatementError => {
  if (error.code === SettlementErrorCode.TRANSFER_CONFIRMED) {
    return { code: DomainErrorCode.UNEXPECTED };
  }

  return { code: error.code };
};

const sumCents = (trips: MonthTrip[]): number =>
  trips.reduce((total, trip) => total + trip.balance.amountCents, 0);

/** A passenger always owes their share, a driver is always owed the shares of their passengers. */
const hasExpectedDirection = (trip: MonthTrip): boolean => {
  const expectedDirection = trip.isDriver ? BalanceDirection.IS_OWED : BalanceDirection.OWES;

  return trip.balance.direction === expectedDirection;
};

/** Whether the trips add up to the counts and the totals the server gave with them. */
const isConsistent = (monthTrips: MonthTrips): boolean => {
  const driverTrips = monthTrips.trips.filter((trip) => trip.isDriver);
  const passengerTrips = monthTrips.trips.filter((trip) => !trip.isDriver);

  return (
    monthTrips.trips.every(hasExpectedDirection) &&
    driverTrips.length === monthTrips.driverTripCount &&
    passengerTrips.length === monthTrips.passengerTripCount &&
    sumCents(driverTrips) === monthTrips.driverCents &&
    sumCents(passengerTrips) === monthTrips.passengerCents
  );
};

// The names of the driver and of the passengers stop here.
const toStatementLine = (trip: MonthTrip): StatementLine => ({
  date: trip.date,
  isDriver: trip.isDriver,
  amountCents: trip.balance.amountCents,
  concernedMonth: trip.concernedMonth,
});

/** What a statement says besides the trips of its month. */
export type StatementHeader = Pick<
  MonthlyStatement,
  'createdOn' | 'employeeName' | 'employerName' | 'month'
>;

/**
 * Builds the statement of a month from the trips the server booked. Trips that do not add up to
 * their totals are refused: an employee signs this document, so it is right or it does not exist.
 */
export const toMonthlyStatement = (
  header: StatementHeader,
  monthTrips: MonthTrips,
): Result<MonthlyStatement, StatementError> => {
  if (monthTrips.trips.length === 0) {
    return err({ code: StatementErrorCode.EMPTY_MONTH });
  }
  if (!isConsistent(monthTrips)) {
    return err({ code: DomainErrorCode.UNEXPECTED });
  }
  const lines = monthTrips.trips
    .map(toStatementLine)
    .sort((a, b) => compareLocalDates(a.date, b.date));

  return ok({
    month: header.month,
    employeeName: header.employeeName,
    employerName: header.employerName,
    createdOn: header.createdOn,
    carpoolDayCount: new Set(lines.map((line) => line.date)).size,
    lines,
    passengerTripCount: monthTrips.passengerTripCount,
    passengerCents: monthTrips.passengerCents,
    driverTripCount: monthTrips.driverTripCount,
    driverCents: monthTrips.driverCents,
  });
};
