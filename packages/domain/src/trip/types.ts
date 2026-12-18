import type { Result } from 'neverthrow';

/** Amounts are integer euro cents, never floating-point euros. */
export type Cents = number;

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

export const TripErrorCode = {
  INVALID_PRICE: 'invalidPrice',
  PRICE_OUT_OF_RANGE: 'priceOutOfRange',
  TOO_MANY_PARTICIPANTS: 'tooManyParticipants',
  DUPLICATE_PARTICIPANT: 'duplicateParticipant',
  /** The split broke its own invariant: a bug, never a user error. */
  SPLIT_INVARIANT_VIOLATED: 'splitInvariantViolated',
} as const;
export type TripErrorCode = (typeof TripErrorCode)[keyof typeof TripErrorCode];

export interface TripError {
  code: TripErrorCode;
}

/**
 * A round trip: outbound and return legs cannot be booked separately, so a
 * participant always takes part in both and the price covers the whole round trip.
 */
export interface TripCostInput {
  priceCents: Cents;
  driverId: string;
  passengerIds: string[];
}

export interface TripShare {
  participantId: string;
  amountCents: Cents;
}

export interface TripService {
  splitCost: (input: TripCostInput) => Result<TripShare[], TripError>;
}
