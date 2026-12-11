import { splitTripCost } from '@/services/domain/trip/helper';
import { TripErrorCode } from '@/services/domain/trip/types';

describe('splitTripCost', () => {
  it('splits the price equally between the driver and the passengers', () => {
    const result = splitTripCost({ priceCents: 900, driverId: 'd', passengerIds: ['p1', 'p2'] });

    expect(result._unsafeUnwrap()).toEqual([
      { participantId: 'd', amountCents: 300 },
      { participantId: 'p1', amountCents: 300 },
      { participantId: 'p2', amountCents: 300 },
    ]);
  });

  it('gives the leftover cents to the first participants by id, so shares sum to the price', () => {
    const result = splitTripCost({ priceCents: 1000, driverId: 'c', passengerIds: ['a', 'b'] });

    const shares = result._unsafeUnwrap();
    expect(shares).toEqual([
      { participantId: 'a', amountCents: 334 },
      { participantId: 'b', amountCents: 333 },
      { participantId: 'c', amountCents: 333 },
    ]);
    expect(shares.reduce((sum, s) => sum + s.amountCents, 0)).toBe(1000);
  });

  it('charges the whole price to a driver travelling alone', () => {
    const result = splitTripCost({ priceCents: 450, driverId: 'd', passengerIds: [] });

    expect(result._unsafeUnwrap()).toEqual([{ participantId: 'd', amountCents: 450 }]);
  });

  it('accepts a free trip', () => {
    const result = splitTripCost({ priceCents: 0, driverId: 'd', passengerIds: ['p'] });

    expect(result._unsafeUnwrap().map((s) => s.amountCents)).toEqual([0, 0]);
  });

  it.each([-1, 10.5, Number.NaN])('rejects the invalid price %p', (priceCents) => {
    const result = splitTripCost({ priceCents, driverId: 'd', passengerIds: ['p'] });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.INVALID_PRICE });
  });

  it('rejects a driver listed as a passenger', () => {
    const result = splitTripCost({ priceCents: 600, driverId: 'd', passengerIds: ['d', 'p'] });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.DUPLICATE_PARTICIPANT });
  });

  it('rejects a passenger listed twice', () => {
    const result = splitTripCost({ priceCents: 600, driverId: 'd', passengerIds: ['p', 'p'] });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.DUPLICATE_PARTICIPANT });
  });
});
