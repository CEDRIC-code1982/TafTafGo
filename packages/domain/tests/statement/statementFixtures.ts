import {
  BalanceDirection,
  type MonthBalance,
  type MonthTrip,
  type MonthTrips,
} from '../../src/settlement/types';
import { toTripId } from '../../src/shared/ids';
import { monthOf } from '../../src/shared/localDate';
import { localDate, money } from '../fixtures';

export const NOVEMBER = monthOf(localDate('2026-11-01'));
export const OCTOBER = monthOf(localDate('2026-10-01'));

export const owes = (cents: number): MonthBalance => ({
  direction: BalanceDirection.OWES,
  amountCents: money(cents),
});

export const isOwed = (cents: number): MonthBalance => ({
  direction: BalanceDirection.IS_OWED,
  amountCents: money(cents),
});

const aMonthTrip = (id: string, date: string, overrides: Partial<MonthTrip>): MonthTrip => ({
  tripId: toTripId(id)._unsafeUnwrap(),
  date: localDate(date),
  isDriver: false,
  driverFirstName: 'Paul',
  passengerFirstNames: ['Léa', 'Zoé'],
  priceCents: money(800),
  participantCount: 3,
  balance: owes(267),
  concernedMonth: null,
  ...overrides,
});

/** Newest first, as the server lists them; two of them on the same day, one from October. */
export const MONTH_TRIPS: MonthTrips = {
  balance: { direction: BalanceDirection.EVEN, amountCents: money(0) },
  passengerCents: money(534),
  passengerTripCount: 2,
  driverCents: money(884),
  driverTripCount: 2,
  trips: [
    aMonthTrip('trip-4', '2026-11-04', { isDriver: true, balance: isOwed(534) }),
    aMonthTrip('trip-3', '2026-11-03', {}),
    aMonthTrip('trip-2', '2026-11-03', { isDriver: true, balance: isOwed(350) }),
    aMonthTrip('trip-1', '2026-10-30', { concernedMonth: OCTOBER }),
  ],
};

export const NO_TRIPS: MonthTrips = {
  balance: { direction: BalanceDirection.EVEN, amountCents: money(0) },
  passengerCents: money(0),
  passengerTripCount: 0,
  driverCents: money(0),
  driverTripCount: 0,
  trips: [],
};
