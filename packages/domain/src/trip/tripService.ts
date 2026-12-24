import { err, errAsync, ok, Result } from 'neverthrow';

import { splitTripCost } from './helper';
import {
  MAX_TRIP_PERIOD_DAYS,
  MAX_TRIP_PRICE_CENTS,
  MAX_TRIP_SEATS,
  MIN_TRIP_PRICE_CENTS,
  MIN_TRIP_SEATS,
  TripErrorCode,
  type FullCarPreview,
  type Trip,
  type TripAttendance,
  type TripError,
  type TripOverview,
  type TripService,
  type TripServiceParams,
  type TripShare,
  type TripSplitPreview,
  type TripTerms,
  type TripValidation,
} from './types';
import { toMemberId } from '../shared/ids';
import { addDays, compareLocalDates } from '../shared/localDate';
import { DomainErrorCode, type LocalDate, type MemberId, type Money } from '../shared/types';

/** 'HH:MM', from 00:00 to 23:59. */
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const SPLIT_INVARIANT_ERROR: TripError = { code: TripErrorCode.SPLIT_INVARIANT_VIOLATED };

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

  // Shares come back driver first, then the passengers, who all pay the same.
  const toFullCarPreview = (shares: TripShare[]): Result<FullCarPreview, TripError> => {
    const [driverShare, passengerShare] = shares;
    if (driverShare === undefined || passengerShare === undefined) {
      return err(SPLIT_INVARIANT_ERROR);
    }

    return ok({
      participantCount: shares.length,
      passengerShareCents: passengerShare.amountCents,
      driverShareCents: driverShare.amountCents,
      isEven: driverShare.amountCents === passengerShare.amountCents,
    });
  };

  // The amounts the server booked are shown as they are, never computed again.
  const toBookedSplit = (trip: Trip, validation: TripValidation): TripSplitPreview | null => {
    if (validation.passengerShareCents === null) {
      return null;
    }

    return {
      participantCount: trip.passengers.length + 1,
      passengerShareCents: validation.passengerShareCents,
      isEven: validation.driverShareCents === validation.passengerShareCents,
    };
  };

  const toSplit = (trip: Trip): Result<TripSplitPreview | null, TripError> => {
    if (trip.validation !== null) {
      return ok(toBookedSplit(trip, trip.validation));
    }
    if (trip.isCancelled || trip.passengers.length === 0) {
      return ok(null);
    }

    return splitCost({
      priceCents: trip.priceCents,
      driverId: trip.driver.memberId,
      passengerIds: trip.passengers.map((passenger) => passenger.memberId),
    })
      .andThen(toFullCarPreview)
      .map((preview) => ({
        participantCount: preview.participantCount,
        passengerShareCents: preview.passengerShareCents,
        isEven: preview.isEven,
      }));
  };

  const isValidSeats = (seats: number): boolean =>
    Number.isInteger(seats) && seats >= MIN_TRIP_SEATS && seats <= MAX_TRIP_SEATS;

  const isValidPrice = (priceCents: Money): boolean =>
    priceCents >= MIN_TRIP_PRICE_CENTS && priceCents <= MAX_TRIP_PRICE_CENTS;

  // Times are zero-padded: comparing them as strings compares them as times.
  const areValidTimes = (terms: TripTerms): boolean =>
    TIME_PATTERN.test(terms.departureTime) &&
    TIME_PATTERN.test(terms.returnTime) &&
    terms.returnTime > terms.departureTime;

  const checkTerms = (terms: TripTerms): Result<void, TripError> => {
    if (!isValidPrice(terms.priceCents)) {
      return err({ code: TripErrorCode.PRICE_OUT_OF_RANGE });
    }
    if (!isValidSeats(terms.seats) || !areValidTimes(terms)) {
      return err({ code: DomainErrorCode.INVALID_INPUT });
    }

    return ok(undefined);
  };

  const countFreeSeats = (trip: Trip): number => {
    if (trip.isCancelled || trip.validation !== null) {
      return 0;
    }

    return Math.max(trip.seats - trip.passengers.length, 0);
  };

  const toOverview = (trip: Trip): Result<TripOverview, TripError> =>
    toSplit(trip).map((split) => ({
      ...trip,
      freeSeats: countFreeSeats(trip),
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

  const joinTrip: TripService['joinTrip'] = (tripId, priceCents) =>
    params.tripRepository.join(tripId, priceCents);

  const leaveTrip: TripService['leaveTrip'] = (tripId) => params.tripRepository.leave(tripId);

  const previewFullCar: TripService['previewFullCar'] = (priceCents, seats) => {
    if (!isValidSeats(seats)) {
      return err({ code: DomainErrorCode.INVALID_INPUT });
    }

    // The shares depend on the number of participants only: the seats are
    // filled with placeholder passengers.
    const passengerIds = Result.combine(
      Array.from({ length: seats }, (_, index) => toMemberId(`passenger-${index}`)),
    );

    return toMemberId('driver')
      .andThen((driverId) =>
        passengerIds.andThen((ids) => splitCost({ priceCents, driverId, passengerIds: ids })),
      )
      .andThen(toFullCarPreview);
  };

  const proposeTrip: TripService['proposeTrip'] = (proposal) =>
    checkTerms(proposal).asyncAndThen(() => params.tripRepository.create(proposal));

  const updateTrip: TripService['updateTrip'] = (tripId, terms) =>
    checkTerms(terms).asyncAndThen(() => params.tripRepository.update(tripId, terms));

  const cancelTrip: TripService['cancelTrip'] = (tripId, passengerIds) =>
    params.tripRepository.cancel(tripId, passengerIds);

  // Someone added by a past validation is shown on the trip: they are a rider or an absentee
  // like the others, and only a colleague the trip does not show yet is added.
  const toAttendance = (trip: Trip, aboardIds: MemberId[]): TripAttendance => {
    const shownIds = [...trip.passengers, ...trip.absentees].map((person) => person.memberId);

    return {
      priceCents: trip.priceCents,
      validatedAt: trip.validation?.validatedAt ?? null,
      riderIds: shownIds.filter((id) => aboardIds.includes(id)),
      absenteeIds: shownIds.filter((id) => !aboardIds.includes(id)),
      addedIds: aboardIds.filter((id) => !shownIds.includes(id)),
    };
  };

  // Splitting the price first refuses what the server would refuse: too many people aboard, the
  // same one twice, or the driver counted as their own passenger.
  const validateTrip: TripService['validateTrip'] = (trip, aboardIds) =>
    splitCost({
      priceCents: trip.priceCents,
      driverId: trip.driver.memberId,
      passengerIds: aboardIds,
    }).asyncAndThen(() => params.tripRepository.validate(trip.id, toAttendance(trip, aboardIds)));

  const listCandidates: TripService['listCandidates'] = (tripId) =>
    params.tripRepository.listCandidates(tripId);

  return {
    splitCost,
    listTrips,
    joinTrip,
    leaveTrip,
    previewFullCar,
    proposeTrip,
    updateTrip,
    cancelTrip,
    validateTrip,
    listCandidates,
  };
};
