import { isOwed, MONTH_TRIPS, NO_TRIPS, NOVEMBER, OCTOBER, owes } from './statementFixtures';
import { SettlementErrorCode, type MonthTrips } from '../../src/settlement/types';
import { DomainErrorCode } from '../../src/shared/types';
import {
  normalizeStatementName,
  toMonthlyStatement,
  toStatementError,
} from '../../src/statement/helper';
import { MAX_STATEMENT_NAME_LENGTH, StatementErrorCode } from '../../src/statement/types';
import { localDate, money } from '../fixtures';

const HEADER = {
  createdOn: localDate('2026-12-02'),
  employeeName: 'Léa Martin',
  employerName: 'Atelier Durand',
  month: NOVEMBER,
};

describe('normalizeStatementName', () => {
  it('trims the name and leaves one space between its words', () => {
    expect(normalizeStatementName('  Léa \t  Martin\n')._unsafeUnwrap()).toBe('Léa Martin');
  });

  it.each(['', '   ', '\n\t'])('refuses the empty name %j', (name) => {
    expect(normalizeStatementName(name)._unsafeUnwrapErr()).toEqual({
      code: StatementErrorCode.INVALID_NAME,
    });
  });

  it('counts characters, up to the maximum included', () => {
    const longestName = '🚗'.repeat(MAX_STATEMENT_NAME_LENGTH);

    expect(normalizeStatementName(longestName)._unsafeUnwrap()).toBe(longestName);
    expect(normalizeStatementName(`${longestName}a`)._unsafeUnwrapErr()).toEqual({
      code: StatementErrorCode.INVALID_NAME,
    });
  });
});

describe('toStatementError', () => {
  it('keeps the shared codes and hides the one of a payment', () => {
    expect(toStatementError({ code: DomainErrorCode.OFFLINE })).toEqual({
      code: DomainErrorCode.OFFLINE,
    });
    expect(toStatementError({ code: SettlementErrorCode.TRANSFER_CONFIRMED })).toEqual({
      code: DomainErrorCode.UNEXPECTED,
    });
  });
});

describe('toMonthlyStatement', () => {
  it('lists the trips oldest first, with their booked amounts and nobody’s name', () => {
    const statement = toMonthlyStatement(HEADER, MONTH_TRIPS)._unsafeUnwrap();

    // toStrictEqual: a line holding a colleague's name, even undefined, fails here.
    expect(statement).toStrictEqual({
      month: NOVEMBER,
      employeeName: 'Léa Martin',
      employerName: 'Atelier Durand',
      createdOn: '2026-12-02',
      carpoolDayCount: 3,
      lines: [
        { date: '2026-10-30', isDriver: false, amountCents: 267, concernedMonth: OCTOBER },
        { date: '2026-11-03', isDriver: false, amountCents: 267, concernedMonth: null },
        { date: '2026-11-03', isDriver: true, amountCents: 350, concernedMonth: null },
        { date: '2026-11-04', isDriver: true, amountCents: 534, concernedMonth: null },
      ],
      passengerTripCount: 2,
      passengerCents: 534,
      driverTripCount: 2,
      driverCents: 884,
    });
  });

  it('leaves the trips it was given in their order', () => {
    toMonthlyStatement(HEADER, MONTH_TRIPS);

    expect(MONTH_TRIPS.trips.map((trip) => trip.tripId)).toEqual([
      'trip-4',
      'trip-3',
      'trip-2',
      'trip-1',
    ]);
  });

  it('refuses a month without any trip', () => {
    expect(toMonthlyStatement(HEADER, NO_TRIPS)._unsafeUnwrapErr()).toEqual({
      code: StatementErrorCode.EMPTY_MONTH,
    });
  });

  const [firstTrip, ...otherTrips] = MONTH_TRIPS.trips;
  const withFirstBalance = (balance: MonthTrips['balance']): Partial<MonthTrips> => ({
    trips: firstTrip === undefined ? [] : [{ ...firstTrip, balance }, ...otherTrips],
  });

  it.each<[string, Partial<MonthTrips>]>([
    ['the total as a passenger', { passengerCents: money(535) }],
    ['the total as a driver', { driverCents: money(883) }],
    ['the count as a passenger', { passengerTripCount: 3 }],
    ['the count as a driver', { driverTripCount: 1 }],
    ['the amount of a trip', withFirstBalance(isOwed(533))],
    ['the direction of a trip', withFirstBalance(owes(534))],
  ])('refuses a month where %s does not match the rest', (_, overrides) => {
    const result = toMonthlyStatement(HEADER, { ...MONTH_TRIPS, ...overrides });

    expect(result._unsafeUnwrapErr()).toEqual({ code: DomainErrorCode.UNEXPECTED });
  });
});
