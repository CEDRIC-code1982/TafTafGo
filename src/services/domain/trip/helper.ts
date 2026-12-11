import { err, ok, type Result } from 'neverthrow';

import { TripErrorCode, type TripCostInput, type TripError, type TripShare } from './types';

/**
 * Splits a round-trip price between every participant, driver included.
 *
 * The price is shared equally; when it does not divide evenly, the leftover
 * cents (at most participants - 1) go one each to the first participants in
 * ascending id order, so the result is deterministic and always sums to the price.
 */
export const splitTripCost = (input: TripCostInput): Result<TripShare[], TripError> => {
  if (!Number.isInteger(input.priceCents) || input.priceCents < 0) {
    return err({ code: TripErrorCode.INVALID_PRICE });
  }

  const participantIds = [input.driverId, ...input.passengerIds];
  if (new Set(participantIds).size !== participantIds.length) {
    return err({ code: TripErrorCode.DUPLICATE_PARTICIPANT });
  }

  const sortedIds = [...participantIds].sort();
  const baseShare = Math.floor(input.priceCents / sortedIds.length);
  const remainder = input.priceCents - baseShare * sortedIds.length;

  return ok(
    sortedIds.map((participantId, i) => ({
      participantId,
      amountCents: i < remainder ? baseShare + 1 : baseShare,
    })),
  );
};
