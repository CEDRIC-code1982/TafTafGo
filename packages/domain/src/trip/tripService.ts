import { err, errAsync, ok, Result } from 'neverthrow';

import { splitTripCost } from './helper';
import {
  MAX_TRIP_PERIOD_DAYS,
  TripErrorCode,
  type Trip,
  type TripError,
  type TripOverview,
  type TripService,
  type TripServiceParams,
  type TripSplitPreview,
} from './types';
import { addDays, compareLocalDates } from '../shared/localDate';
import { DomainErrorCode, type LocalDate } from '../shared/types';

export const createTripService = (params: TripServiceParams): TripService => {
  // splitTripCost throws only on a broken invariant (a bug): the service turns
  // it into an error Result, so no exception crosses the domain boundary.
  const splitTripCostSafely = Result.fromThrowable(splitTripCost, (): TripError => ({
    code: TripErrorCode.SPLIT_INVARIANT_VIOLATED,
  }));

  const splitCost: TripService['splitCost'] = (input) =>
    splitTripCostSafely(input).andThen((result) => result);

  // A period runs forward, from one day to another included, over 31 days at most.
  const isValidPeriod = (from: LocalDate, to: LocalDate): boolean =>
    compareLocalDates(from, to) <= 0 &&
    addDays(from, MAX_TRIP_PERIOD_DAYS - 1).match(
      (lastDay) => compareLocalDates(to, lastDay) <= 0,
      () => false,
    );

  const previewSplit = (trip: Trip): Result<TripSplitPreview | null, TripError> => {
    if (trip.passengers.length === 0) {
      return ok(null);
    }

    return splitCost({
      priceCents: trip.priceCents,
      driverId: trip.driver.memberId,
      passengerIds: trip.passengers.map((passenger) => passenger.memberId),
    }).andThen((shares) => {
      // Shares come back driver first, then the passengers, who all pay the same.
      const [driverShare, passengerShare] = shares;
      if (driverShare === undefined || passengerShare === undefined) {
        return err({ code: TripErrorCode.SPLIT_INVARIANT_VIOLATED });
      }

      return ok({
        participantCount: shares.length,
        passengerShareCents: passengerShare.amountCents,
        isEven: driverShare.amountCents === passengerShare.amountCents,
      });
    });
  };

  const toOverview = (trip: Trip): Result<TripOverview, TripError> =>
    previewSplit(trip).map((split) => ({
      ...trip,
      freeSeats: Math.max(trip.seats - trip.passengers.length, 0),
      split,
      isMeAboard: trip.driver.isMe || trip.passengers.some((passenger) => passenger.isMe),
    }));

  const listTrips: TripService['listTrips'] = (from, to) => {
    if (!isValidPeriod(from, to)) {
      return errAsync({ code: DomainErrorCode.INVALID_INPUT });
    }

    return params.tripRepository
      .listBetween(from, to)
      .andThen((trips) => Result.combine(trips.map(toOverview)));
  };

  const joinTrip: TripService['joinTrip'] = (tripId) => params.tripRepository.join(tripId);

  const leaveTrip: TripService['leaveTrip'] = (tripId) => params.tripRepository.leave(tripId);

  return { splitCost, listTrips, joinTrip, leaveTrip };
};
