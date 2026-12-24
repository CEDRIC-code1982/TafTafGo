import { aTripOverview } from '../../utils/tripFixtures';
import { hasLeft } from '@/features/today/helper';

const TRIP = aTripOverview();
const DEPARTURE = Date.parse(TRIP.departsAt);

describe('hasLeft', () => {
  it.each([
    ['a moment before the departure', DEPARTURE - 1, false],
    ['at the departure time', DEPARTURE, true],
    ['later', DEPARTURE + 1, true],
  ])('tells whether the trip has left %s', (_moment, currentTime, isGone) => {
    expect(hasLeft(TRIP, currentTime)).toBe(isGone);
  });
});
