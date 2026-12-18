import * as fc from 'fast-check';

import { assertValidSplit, splitTripCost } from '../../src/trip/helper';
import {
  MAX_TRIP_PARTICIPANTS,
  MAX_TRIP_PRICE_CENTS,
  MIN_TRIP_PRICE_CENTS,
  TripErrorCode,
  type TripShare,
} from '../../src/trip/types';

/** Ids of a trip with the given number of participants: the driver, then p1, p2… */
const buildTrip = (participantCount: number) => ({
  driverId: 'driver',
  passengerIds: Array.from({ length: participantCount - 1 }, (_, i) => `p${i + 1}`),
});

const sumShares = (shares: TripShare[]) => shares.reduce((sum, s) => sum + s.amountCents, 0);

describe('splitTripCost', () => {
  it('rounds every passenger share up to the cent and lets the driver absorb the gap', () => {
    const result = splitTripCost({ priceCents: 800, driverId: 'd', passengerIds: ['p1', 'p2'] });

    expect(result._unsafeUnwrap()).toEqual([
      { participantId: 'd', amountCents: 266 },
      { participantId: 'p1', amountCents: 267 },
      { participantId: 'p2', amountCents: 267 },
    ]);
  });

  it('returns the driver first, then the passengers in input order', () => {
    const result = splitTripCost({ priceCents: 900, driverId: 'c', passengerIds: ['b', 'a'] });

    expect(result._unsafeUnwrap().map((s) => s.participantId)).toEqual(['c', 'b', 'a']);
  });

  it('charges the whole price to a driver travelling alone', () => {
    const result = splitTripCost({ priceCents: 450, driverId: 'd', passengerIds: [] });

    expect(result._unsafeUnwrap()).toEqual([{ participantId: 'd', amountCents: 450 }]);
  });

  // Required edge cases: 1, 2, 3, 4 and 7 participants, prices that divide evenly or not.
  it.each`
    priceCents | participantCount | passengerShare | driverShare
    ${800}     | ${1}             | ${undefined}   | ${800}
    ${800}     | ${2}             | ${400}         | ${400}
    ${800}     | ${3}             | ${267}         | ${266}
    ${800}     | ${4}             | ${200}         | ${200}
    ${800}     | ${7}             | ${115}         | ${110}
    ${1000}    | ${1}             | ${undefined}   | ${1000}
    ${1000}    | ${2}             | ${500}         | ${500}
    ${1000}    | ${3}             | ${334}         | ${332}
    ${1000}    | ${4}             | ${250}         | ${250}
    ${1000}    | ${7}             | ${143}         | ${142}
    ${100}     | ${7}             | ${15}          | ${10}
    ${100}     | ${9}             | ${12}          | ${4}
    ${3000}    | ${7}             | ${429}         | ${426}
    ${3000}    | ${9}             | ${334}         | ${328}
  `(
    'splits $priceCents cents between $participantCount participants',
    ({ priceCents, participantCount, passengerShare, driverShare }) => {
      const shares = splitTripCost({ priceCents, ...buildTrip(participantCount) })._unsafeUnwrap();

      expect(shares[0]?.amountCents).toBe(driverShare);
      for (const share of shares.slice(1)) {
        expect(share.amountCents).toBe(passengerShare);
      }
      expect(sumShares(shares)).toBe(priceCents);
    },
  );

  // 0.01 €, 0.05 € and 999.99 € fall outside the allowed price range.
  it.each([1, 5, 99, 3001, 99999])('rejects the out-of-range price %p', (priceCents) => {
    const result = splitTripCost({ priceCents, driverId: 'd', passengerIds: ['p'] });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.PRICE_OUT_OF_RANGE });
  });

  it.each([10.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects the non-integer price %p',
    (priceCents) => {
      const result = splitTripCost({ priceCents, driverId: 'd', passengerIds: ['p'] });

      expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.INVALID_PRICE });
    },
  );

  it('rejects more participants than a car holds', () => {
    const result = splitTripCost({ priceCents: 1000, ...buildTrip(MAX_TRIP_PARTICIPANTS + 1) });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.TOO_MANY_PARTICIPANTS });
  });

  it('rejects a driver listed as a passenger', () => {
    const result = splitTripCost({ priceCents: 600, driverId: 'd', passengerIds: ['d', 'p'] });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.DUPLICATE_PARTICIPANT });
  });

  it('rejects a passenger listed twice', () => {
    const result = splitTripCost({ priceCents: 600, driverId: 'd', passengerIds: ['p', 'p'] });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.DUPLICATE_PARTICIPANT });
  });

  describe('properties', () => {
    const participantCounts = fc.integer({ min: 1, max: MAX_TRIP_PARTICIPANTS });

    it('sums to the price, never goes negative and charges every passenger the same', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: MIN_TRIP_PRICE_CENTS, max: MAX_TRIP_PRICE_CENTS }),
          participantCounts,
          (priceCents, participantCount) => {
            const shares = splitTripCost({
              priceCents,
              ...buildTrip(participantCount),
            })._unsafeUnwrap();
            const driverShare = shares[0]?.amountCents ?? Number.NaN;
            const passengerShares = shares.slice(1).map((s) => s.amountCents);

            expect(sumShares(shares)).toBe(priceCents);
            expect(shares.every((s) => s.amountCents >= 0)).toBe(true);
            expect(new Set(passengerShares).size).toBeLessThanOrEqual(1);
            // The driver never pays more than a passenger, and absorbs at most one cent per passenger.
            for (const passengerShare of passengerShares) {
              expect(passengerShare - driverShare).toBeGreaterThanOrEqual(0);
              expect(passengerShare - driverShare).toBeLessThan(participantCount);
            }
          },
        ),
      );
    });

    it('rejects any price from 0.01 € to 1,000 € outside the allowed range', () => {
      const outOfRangePrices = fc.oneof(
        fc.integer({ min: 1, max: MIN_TRIP_PRICE_CENTS - 1 }),
        fc.integer({ min: MAX_TRIP_PRICE_CENTS + 1, max: 100000 }),
      );

      fc.assert(
        fc.property(outOfRangePrices, participantCounts, (priceCents, participantCount) => {
          const result = splitTripCost({ priceCents, ...buildTrip(participantCount) });

          expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.PRICE_OUT_OF_RANGE });
        }),
      );
    });
  });
});

describe('assertValidSplit', () => {
  it('accepts shares that sum to the price', () => {
    expect(() =>
      assertValidSplit(
        [
          { participantId: 'd', amountCents: 266 },
          { participantId: 'p', amountCents: 534 },
        ],
        800,
      ),
    ).not.toThrow();
  });

  it('throws when the shares do not sum to the price', () => {
    expect(() => assertValidSplit([{ participantId: 'd', amountCents: 799 }], 800)).toThrow(
      'Shares sum to 799 cents instead of 800',
    );
  });

  it('throws on a negative share', () => {
    expect(() =>
      assertValidSplit(
        [
          { participantId: 'd', amountCents: -1 },
          { participantId: 'p', amountCents: 801 },
        ],
        800,
      ),
    ).toThrow('Negative share for d');
  });
});
