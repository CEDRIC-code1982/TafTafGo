import { createTripService } from '../../src/trip/tripService';

describe('tripService.splitCost', () => {
  it('delegates to the cost split rule', () => {
    const tripService = createTripService();

    const result = tripService.splitCost({ priceCents: 200, driverId: 'd', passengerIds: ['p'] });

    expect(result.isOk()).toBe(true);
    expect(result._unsafeUnwrap()).toHaveLength(2);
  });
});
