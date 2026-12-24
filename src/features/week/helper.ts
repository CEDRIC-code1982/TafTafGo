import { isMeAbsent } from '../today';
import { compareLocalDates, type LocalDate, type TripOverview } from '@taftafgo/domain/types';

/** The trip the signed-in user drives or rides in that day: it wins over what they had planned. */
export const findMyTrip = (trips: TripOverview[], date: LocalDate): TripOverview | undefined =>
  trips.find(
    (trip) =>
      trip.date === date &&
      !trip.isCancelled &&
      !isMeAbsent(trip) &&
      (trip.driver.isMe || trip.isMeAboard),
  );

export const isDayPast = (date: LocalDate, today: LocalDate): boolean =>
  compareLocalDates(date, today) < 0;
