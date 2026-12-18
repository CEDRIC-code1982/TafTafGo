import * as helper from '../../src/trip/helper';
import { createTripService } from '../../src/trip/tripService';
import { TripErrorCode } from '../../src/trip/types';
import { memberId, money } from '../fixtures';

const D = memberId('d');
const P = memberId('p');

describe('tripService.splitCost', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns the split of the cost split rule', () => {
    const tripService = createTripService();

    const result = tripService.splitCost({
      priceCents: money(800),
      driverId: D,
      passengerIds: [P],
    });

    expect(result._unsafeUnwrap()).toEqual([
      { participantId: 'd', amountCents: 400 },
      { participantId: 'p', amountCents: 400 },
    ]);
  });

  it('returns the error of an invalid input', () => {
    const tripService = createTripService();

    const result = tripService.splitCost({ priceCents: money(50), driverId: D, passengerIds: [] });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.PRICE_OUT_OF_RANGE });
  });

  it('turns a broken invariant into an error Result instead of an exception', () => {
    jest.spyOn(helper, 'splitTripCost').mockImplementation(() => {
      throw new Error('Shares sum to 799 cents instead of 800');
    });
    const tripService = createTripService();

    const result = tripService.splitCost({
      priceCents: money(800),
      driverId: D,
      passengerIds: [P],
    });

    expect(result._unsafeUnwrapErr()).toEqual({ code: TripErrorCode.SPLIT_INVARIANT_VIOLATED });
  });
});
