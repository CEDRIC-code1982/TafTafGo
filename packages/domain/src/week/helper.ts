import { Result } from 'neverthrow';

import { WorkWeekId, type WorkWeek } from './types';
import { addDays, isoWeekdayOf } from '../shared/localDate';
import type { LocalDate } from '../shared/types';

const DAYS_PER_WEEK = 7;

/** Monday to Friday, as numbers of days after Monday. */
const WORKDAY_OFFSETS = [0, 1, 2, 3, 4];

/** Number of working days in a week, hence of choices in a typical week. */
export const WORKDAY_COUNT = WORKDAY_OFFSETS.length;

/**
 * The week of today and the one after, the only ones that can be planned. On
 * a weekend the current week is over: its five days are all in the past.
 */
export const toWorkWeeks = (today: LocalDate): WorkWeek[] => {
  const toDates = (weekOffset: number) =>
    isoWeekdayOf(today).andThen((weekday) =>
      Result.combine(
        WORKDAY_OFFSETS.map((offset) =>
          addDays(today, weekOffset * DAYS_PER_WEEK + offset - (weekday - 1)),
        ),
      ),
    );

  return Result.combine([toDates(0), toDates(1)]).match(
    (weeks) =>
      weeks.map((dates, i) => ({ id: i === 0 ? WorkWeekId.CURRENT : WorkWeekId.NEXT, dates })),
    // Out of reach for a real day: only the last days of year 9999 have no next week.
    () => [],
  );
};
