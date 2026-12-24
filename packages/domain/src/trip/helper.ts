import { err, ok, type Result } from 'neverthrow';

import {
  MAX_TRIP_PARTICIPANTS,
  MAX_TRIP_PRICE_CENTS,
  MIN_TRIP_PRICE_CENTS,
  TripErrorCode,
  type TripCostInput,
  type TripError,
  type TripShare,
} from './types';
import { toMoney } from '../shared/money';
import type { MemberId, Money } from '../shared/types';

/** A share before it is checked: its amount is a plain number of cents. */
export interface RawTripShare {
  participantId: MemberId;
  amountCents: number;
}

/**
 * Checks the invariant of every split, then turns the shares into amounts:
 * they sum exactly to the price and each one is a valid amount (a
 * non-negative integer). Throws otherwise: a broken invariant is a bug in the
 * split, never a user error, and the trip service turns it into a
 * `SPLIT_INVARIANT_VIOLATED` Result so that no exception leaves the domain.
 */
export const toValidSplit = (rawShares: RawTripShare[], priceCents: Money): TripShare[] => {
  let totalCents = 0;
  const shares: TripShare[] = [];
  for (const rawShare of rawShares) {
    const amountCents = toMoney(rawShare.amountCents);
    if (amountCents.isErr()) {
      throw new Error(
        `Invalid share of ${rawShare.amountCents} cents for ${rawShare.participantId}`,
      );
    }
    totalCents += amountCents.value;
    shares.push({ participantId: rawShare.participantId, amountCents: amountCents.value });
  }
  if (totalCents !== priceCents) {
    throw new Error(`Shares sum to ${totalCents} cents instead of ${priceCents}`);
  }

  return shares;
};

/**
 * Splits a round-trip price between every participant, driver included.
 *
 * Every passenger pays the price divided by the number of participants,
 * rounded up to the cent; the driver absorbs the difference
 * (800 cents for 3 → passengers 267 and 267, driver 266). This is the only
 * place where an amount is divided: the app and the monthly settlement both
 * call it.
 *
 * The price is a Money, so it is already an integer number of cents. Invalid
 * input returns an error Result. A broken invariant (see toValidSplit)
 * throws, because it can only come from a bug here.
 *
 * Shares come back driver first, then passengers in input order.
 */
export const splitTripCost = (input: TripCostInput): Result<TripShare[], TripError> => {
  if (input.priceCents < MIN_TRIP_PRICE_CENTS || input.priceCents > MAX_TRIP_PRICE_CENTS) {
    return err({ code: TripErrorCode.PRICE_OUT_OF_RANGE });
  }

  const participantIds = [input.driverId, ...input.passengerIds];
  if (participantIds.length > MAX_TRIP_PARTICIPANTS) {
    return err({ code: TripErrorCode.TOO_MANY_PARTICIPANTS });
  }
  if (new Set(participantIds).size !== participantIds.length) {
    return err({ code: TripErrorCode.DUPLICATE_PARTICIPANT });
  }

  // Exact: both operands are small integers, so the quotient is either an
  // integer or far enough from one for Math.ceil to round it correctly.
  const passengerShareCents = Math.ceil(input.priceCents / participantIds.length);
  const driverShareCents = input.priceCents - passengerShareCents * input.passengerIds.length;
  const rawShares = [
    { participantId: input.driverId, amountCents: driverShareCents },
    ...input.passengerIds.map((participantId) => ({
      participantId,
      amountCents: passengerShareCents,
    })),
  ];

  return ok(toValidSplit(rawShares, input.priceCents));
};
