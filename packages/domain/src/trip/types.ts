import type { Result, ResultAsync } from 'neverthrow';

import type { DomainErrorCode, GroupId, LocalDate, MemberId, Money, TripId } from '../shared/types';

/**
 * Price bounds of a round trip. The floor keeps the driver's share non-negative:
 * passengers pay the rounded-up share, so the driver gets at least
 * (price - (participants - 1)²) / participants, which is >= 0 for up to
 * MAX_TRIP_PARTICIPANTS participants as soon as the price is >= 64 cents.
 */
export const MIN_TRIP_PRICE_CENTS = 100;
export const MAX_TRIP_PRICE_CENTS = 3000;

/** Driver included. */
export const MAX_TRIP_PARTICIPANTS = 9;

/** Passenger seats a driver offers, the driver's excluded (checked again by the server). */
export const MIN_TRIP_SEATS = 1;
export const MAX_TRIP_SEATS = MAX_TRIP_PARTICIPANTS - 1;

/** A period of trips read at once runs over 31 days at most (checked again by the server). */
export const MAX_TRIP_PERIOD_DAYS = 31;

export const TripErrorCode = {
  PRICE_OUT_OF_RANGE: 'priceOutOfRange',
  TOO_MANY_PARTICIPANTS: 'tooManyParticipants',
  DUPLICATE_PARTICIPANT: 'duplicateParticipant',
  /** The split broke its own invariant: a bug, never a user error. */
  SPLIT_INVARIANT_VIOLATED: 'splitInvariantViolated',
  /** The caller already drives the trip or already has a seat in it. */
  ALREADY_ON_TRIP: 'alreadyOnTrip',
  /** The caller has no seat to give up: not a passenger, or the driver. */
  NOT_ON_TRIP: 'notOnTrip',
  /**
   * Too late to change anything: the day of the trip is over or, for its driver, the trip has
   * already left.
   */
  TRIP_PAST: 'tripPast',
  /** The caller already drives a trip that day, in one of their groups. */
  ALREADY_DRIVING: 'alreadyDriving',
  /** The caller already rides a trip that day as a passenger, in one of their groups. */
  ALREADY_RIDING: 'alreadyRiding',
  /** The driver cancelled the trip: nobody gets in, gets out or changes it any more. */
  TRIP_CANCELLED: 'tripCancelled',
  /** A passenger is aboard: they took their seat at this price, which no longer changes. */
  PRICE_LOCKED: 'priceLocked',
  /** Fewer seats asked for than passengers aboard. */
  SEATS_TAKEN: 'seatsTaken',
  /** The driver changed the price since the caller read it: they get in knowing it, or not at all. */
  PRICE_CHANGED: 'priceChanged',
  /** The departure asked for, for a new trip or one that has not left yet, is already past. */
  DEPARTURE_PAST: 'departurePast',
  /** Someone got in since the driver read who is aboard: they cancel knowing it, or not at all. */
  PASSENGER_JOINED: 'passengerJoined',
} as const;
export type TripErrorCode = (typeof TripErrorCode)[keyof typeof TripErrorCode];

export interface TripError {
  code: TripErrorCode | DomainErrorCode;
}

/**
 * A round trip: outbound and return legs cannot be booked separately, so a
 * participant always takes part in both and the price covers the whole round trip.
 */
export interface TripCostInput {
  priceCents: Money;
  driverId: MemberId;
  passengerIds: MemberId[];
}

export interface TripShare {
  participantId: MemberId;
  amountCents: Money;
}

/** The driver or a passenger of a trip, as the signed-in user sees them. */
export interface TripParticipant {
  memberId: MemberId;
  /** Null once the member deleted their account. */
  firstName: string | null;
  isMe: boolean;
}

/**
 * A trip of a group the signed-in user belongs to. Times are 'HH:MM' in the
 * group's time zone, the return after the departure, both on the trip's day.
 */
export interface Trip {
  id: TripId;
  groupId: GroupId;
  groupName: string;
  date: LocalDate;
  departureTime: string;
  returnTime: string;
  priceCents: Money;
  /** Passenger seats, the driver's excluded. */
  seats: number;
  driver: TripParticipant;
  /** In the order they took their seat. */
  passengers: TripParticipant[];
  /** Cancelled by its driver: only its passengers still see it, and nobody pays for it. */
  isCancelled: boolean;
}

/**
 * What each passenger pays for the trip as it stands, from the cost split rule.
 * Only a preview: the monthly closing computes the amounts that count, on the server.
 */
export interface TripSplitPreview {
  /** Driver included. */
  participantCount: number;
  passengerShareCents: Money;
  /** True when the driver pays exactly the passengers' share: "each". */
  isEven: boolean;
}

/**
 * What each participant would pay once every seat is taken: the driver's share
 * as well, which the driver sees before offering the trip.
 */
export interface FullCarPreview extends TripSplitPreview {
  driverShareCents: Money;
}

/**
 * What a driver sets on their trip, and may change until it leaves. Times are
 * 'HH:MM' in the group's time zone, the return after the departure.
 */
export interface TripTerms {
  departureTime: string;
  returnTime: string;
  priceCents: Money;
  /** Passenger seats, the driver's excluded. */
  seats: number;
}

/** A trip the signed-in user offers to drive. Its group and its day never change afterwards. */
export interface TripProposal extends TripTerms {
  groupId: GroupId;
  date: LocalDate;
}

/** A trip with what a screen needs to show it at a glance. */
export interface TripOverview extends Trip {
  /** None on a cancelled trip. */
  freeSeats: number;
  /** Null while the driver rides alone and on a cancelled trip: nothing to split. */
  split: TripSplitPreview | null;
  isMeAboard: boolean;
}

/** Port to the trips stored on the server. */
export interface TripRepository {
  /** Trips of the user's groups from one day to another included, by date, group, departure. */
  listBetween: (from: LocalDate, to: LocalDate) => ResultAsync<Trip[], TripError>;
  /**
   * Takes a seat for the signed-in user, outbound and return alike. Takes the price they saw: the
   * server refuses when the driver has changed it since.
   */
  join: (tripId: TripId, priceCents: Money) => ResultAsync<void, TripError>;
  /** Gives up the seat of the signed-in user, outbound and return alike. */
  leave: (tripId: TripId) => ResultAsync<void, TripError>;
  /** Offers a trip driven by the signed-in user; returns its id. */
  create: (proposal: TripProposal) => ResultAsync<TripId, TripError>;
  /** Changes a trip the signed-in user drives. */
  update: (tripId: TripId, terms: TripTerms) => ResultAsync<void, TripError>;
  /**
   * Cancels a trip the signed-in user drives; its passengers still see it, as cancelled. Takes the
   * passengers the driver was told about: the server refuses when someone else is aboard.
   */
  cancel: (tripId: TripId, passengerIds: MemberId[]) => ResultAsync<void, TripError>;
}

export interface TripServiceParams {
  tripRepository: TripRepository;
}

export interface TripService {
  splitCost: (input: TripCostInput) => Result<TripShare[], TripError>;
  listTrips: (from: LocalDate, to: LocalDate) => ResultAsync<TripOverview[], TripError>;
  /** Takes a seat at the price the user saw, and at no other. */
  joinTrip: (tripId: TripId, priceCents: Money) => ResultAsync<void, TripError>;
  leaveTrip: (tripId: TripId) => ResultAsync<void, TripError>;
  /** What each participant would pay at this price once the seats are all taken. */
  previewFullCar: (priceCents: Money, seats: number) => Result<FullCarPreview, TripError>;
  /** Checks the proposal, then offers the trip; the server checks its time and the driver. */
  proposeTrip: (proposal: TripProposal) => ResultAsync<TripId, TripError>;
  /** Checks the terms, then changes the trip; the server checks its driver, passengers and time. */
  updateTrip: (tripId: TripId, terms: TripTerms) => ResultAsync<void, TripError>;
  /** Cancels the trip for the passengers the driver was told about, and no one else. */
  cancelTrip: (tripId: TripId, passengerIds: MemberId[]) => ResultAsync<void, TripError>;
}
