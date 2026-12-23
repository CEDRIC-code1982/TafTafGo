import { aLocalDate } from '../../utils/fakeServices';
import { aParticipant, aTripOverview } from '../../utils/tripFixtures';
import { findMyTrip, isDayPast } from '@/features/week/helper';

const DATE = aLocalDate('2026-12-18');

describe('findMyTrip', () => {
  it('finds the trip I drive', () => {
    const trip = aTripOverview({ driver: aParticipant('member-me', 'Nora', true) });

    expect(findMyTrip([aTripOverview(), trip], DATE)).toBe(trip);
  });

  it('finds the trip I ride in', () => {
    const trip = aTripOverview({ isMeAboard: true });

    expect(findMyTrip([aTripOverview(), trip], DATE)).toBe(trip);
  });

  it('ignores the trips of the other days', () => {
    const trip = aTripOverview({ date: aLocalDate('2026-12-17'), isMeAboard: true });

    expect(findMyTrip([trip], DATE)).toBeUndefined();
  });

  it('ignores a cancelled trip', () => {
    const trip = aTripOverview({ isCancelled: true, isMeAboard: true });

    expect(findMyTrip([trip], DATE)).toBeUndefined();
  });

  it('ignores a trip where I was marked absent', () => {
    const trip = aTripOverview({
      absentees: [aParticipant('member-me', 'Nora', true)],
      isMeAboard: false,
    });

    expect(findMyTrip([trip], DATE)).toBeUndefined();
  });
});

describe('isDayPast', () => {
  it.each([
    ['2026-12-17', true],
    ['2026-12-18', false],
    ['2026-12-21', false],
  ])('tells whether %s is over: %s', (date, expected) => {
    expect(isDayPast(aLocalDate(date), DATE)).toBe(expected);
  });
});
