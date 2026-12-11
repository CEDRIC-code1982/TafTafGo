import type { Result } from 'neverthrow';

/** Amounts are integer euro cents, never floating-point euros. */
export type Cents = number;

export const TripErrorCode = {
  INVALID_PRICE: 'invalidPrice',
  DUPLICATE_PARTICIPANT: 'duplicateParticipant',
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
