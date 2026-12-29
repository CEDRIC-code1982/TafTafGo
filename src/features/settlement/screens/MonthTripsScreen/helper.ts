import type { MonthTripItem, MonthTripsContent } from './types';
import {
  formatDayInSentence,
  formatDayNumber,
  formatMoney,
  formatOfMonth,
  formatShortWeekday,
  formatSignedMoney,
  FR,
} from '../../../../locales';
import {
  BalanceDirection,
  type LocalDate,
  type MonthBalance,
  type MonthTrip,
  type MonthTrips,
} from '@taftafgo/domain/types';

const getTitle = (trip: MonthTrip): string => {
  if (trip.isDriver) {
    return FR.today.myCar;
  }
  if (trip.driverFirstName === null) {
    return FR.monthTrips.formerMemberCar;
  }

  return FR.monthTrips.carOf(trip.driverFirstName);
};

/** How the price was shared. Only the driver sees names: their passengers are who pays them. */
const getDetails = (trip: MonthTrip): string => {
  const price = formatMoney(trip.priceCents);
  if (trip.participantCount === 1) {
    return FR.monthTrips.alone(price);
  }
  if (!trip.isDriver) {
    return FR.monthTrips.shared(price, trip.participantCount);
  }
  const passengers = trip.passengerFirstNames.map((name) => name ?? FR.today.formerMember);

  return FR.monthTrips.sharedWith(price, trip.participantCount, passengers.join(', '));
};

const getSpokenAmount = (balance: MonthBalance): string => {
  const amount = formatMoney(balance.amountCents);
  switch (balance.direction) {
    case BalanceDirection.OWES:
      return FR.monthTrips.youOwe(amount);
    case BalanceDirection.IS_OWED:
      return FR.monthTrips.youAreOwed(amount);
    default:
      return FR.monthTrips.nothingDue;
  }
};

const toMonthTripItem = (trip: MonthTrip, today: LocalDate | undefined): MonthTripItem => {
  const { balance, concernedMonth, date } = trip;
  const title = getTitle(trip);
  const details = getDetails(trip);
  const lateNote =
    concernedMonth === null
      ? null
      : FR.monthTrips.validatedLate(formatOfMonth(concernedMonth, today));
  const spokenParts = [formatDayInSentence(date), title, details, lateNote];

  return {
    id: trip.tripId,
    weekday: formatShortWeekday(date),
    dayNumber: formatDayNumber(date),
    title,
    details,
    lateNote,
    amount: formatSignedMoney(balance.amountCents, balance.direction),
    isOwedToMe: balance.direction === BalanceDirection.IS_OWED,
    accessibilityLabel: [...spokenParts, getSpokenAmount(balance)]
      .filter((part) => part !== null)
      .join(', '),
  };
};

/**
 * My trips of a month as their screen shows them. Every amount comes from the server. A month of
 * another year than `today` has its year.
 */
export const toMonthTripsContent = (
  monthTrips: MonthTrips,
  today: LocalDate | undefined,
): MonthTripsContent => {
  const { balance, driverCents, driverTripCount, passengerCents, passengerTripCount } = monthTrips;

  return {
    summary: {
      passengerLabel: FR.monthTrips.asPassenger(passengerTripCount),
      passengerAmount: formatSignedMoney(passengerCents, BalanceDirection.OWES),
      driverLabel: FR.monthTrips.asDriver(driverTripCount),
      driverAmount: formatSignedMoney(driverCents, BalanceDirection.IS_OWED),
      balanceAmount: formatSignedMoney(balance.amountCents, balance.direction),
    },
    trips: monthTrips.trips.map((trip) => toMonthTripItem(trip, today)),
    hasDriven: driverTripCount > 0,
  };
};
