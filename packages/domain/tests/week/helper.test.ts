import { toWorkWeeks } from '../../src/week/helper';
import { WorkWeekId } from '../../src/week/types';
import { localDate } from '../fixtures';

const CURRENT_WEEK = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const NEXT_WEEK = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'];

describe('toWorkWeeks', () => {
  it.each([
    ['Monday', '2026-12-14'],
    ['Wednesday', '2026-12-16'],
    ['Friday', '2026-12-18'],
    ['Saturday', '2026-12-19'],
    ['Sunday', '2026-12-20'],
  ])('gives the week of today and the next one on a %s', (_weekday, today) => {
    expect(toWorkWeeks(localDate(today))).toEqual([
      { id: WorkWeekId.CURRENT, dates: CURRENT_WEEK },
      { id: WorkWeekId.NEXT, dates: NEXT_WEEK },
    ]);
  });

  it('crosses the end of the year', () => {
    expect(toWorkWeeks(localDate('2026-12-30'))).toEqual([
      {
        id: WorkWeekId.CURRENT,
        dates: ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'],
      },
      {
        id: WorkWeekId.NEXT,
        dates: ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'],
      },
    ]);
  });

  it('gives nothing when the calendar ends before the next week', () => {
    expect(toWorkWeeks(localDate('9999-12-31'))).toEqual([]);
  });
});
