import * as fc from 'fast-check';

import {
  addDays,
  compareLocalDates,
  isoWeekdayOf,
  monthOf,
  toLocalDate,
} from '../../src/shared/localDate';
import { DomainErrorCode, type LocalDate } from '../../src/shared/types';
import { localDate } from '../fixtures';

const INVALID_INPUT = { code: DomainErrorCode.INVALID_INPUT };

describe('isoWeekdayOf', () => {
  it.each([
    ['2026-12-14', 1],
    ['2026-12-18', 5],
    ['2026-12-20', 7],
    ['1970-01-01', 4],
    ['1969-12-28', 7], // days before the epoch have a negative number
    ['0001-01-01', 1],
  ])('gives %s the weekday %i', (day, weekday) => {
    expect(isoWeekdayOf(localDate(day))._unsafeUnwrap()).toBe(weekday);
  });

  it('refuses a value that is not a day', () => {
    expect(isoWeekdayOf('demain' as LocalDate)._unsafeUnwrapErr()).toEqual(INVALID_INPUT);
  });
});

describe('toLocalDate', () => {
  it.each(['2026-12-18', '2024-02-29', '2000-02-29', '0001-01-01', '9999-12-31'])(
    'accepts the day %p',
    (value) => {
      expect(toLocalDate(value)._unsafeUnwrap()).toBe(value);
    },
  );

  it.each([
    '2026-02-29', // not a leap year
    '1900-02-29', // a century is a leap year only every 400 years
    '2026-04-31',
    '2026-13-01',
    '2026-00-10',
    '2026-12-00',
    '0000-01-01',
    '2026-1-01',
    '2026-12-18T10:00',
    '18/12/2026',
    '',
  ])('refuses %p', (value) => {
    expect(toLocalDate(value)._unsafeUnwrapErr()).toEqual(INVALID_INPUT);
  });
});

describe('compareLocalDates', () => {
  it('orders days, across months and years', () => {
    const days = ['2027-01-01', '2026-12-18', '2026-02-28', '2026-12-18'].map(localDate);

    expect([...days].sort(compareLocalDates)).toEqual([
      '2026-02-28',
      '2026-12-18',
      '2026-12-18',
      '2027-01-01',
    ]);
  });

  it('returns 0 for the same day', () => {
    expect(compareLocalDates(localDate('2026-12-18'), localDate('2026-12-18'))).toBe(0);
  });
});

describe('addDays', () => {
  it.each`
    date            | days     | expected
    ${'2026-12-18'} | ${0}     | ${'2026-12-18'}
    ${'2026-12-18'} | ${14}    | ${'2027-01-01'}
    ${'2027-01-01'} | ${-1}    | ${'2026-12-31'}
    ${'2024-02-28'} | ${1}     | ${'2024-02-29'}
    ${'2026-02-28'} | ${1}     | ${'2026-03-01'}
    ${'2026-03-29'} | ${1}     | ${'2026-03-30'}
    ${'1970-01-01'} | ${-1}    | ${'1969-12-31'}
    ${'2026-12-18'} | ${36524} | ${'2126-12-18'}
  `('adds $days days to $date', ({ date, days, expected }) => {
    expect(addDays(localDate(date), days)._unsafeUnwrap()).toBe(expected);
  });

  it.each([0.5, Number.NaN, Number.POSITIVE_INFINITY])('refuses %p days', (days) => {
    expect(addDays(localDate('2026-12-18'), days)._unsafeUnwrapErr()).toEqual(INVALID_INPUT);
  });

  it('refuses to leave the years 1 to 9999', () => {
    expect(addDays(localDate('9999-12-31'), 1)._unsafeUnwrapErr()).toEqual(INVALID_INPUT);
    expect(addDays(localDate('0001-01-01'), -1)._unsafeUnwrapErr()).toEqual(INVALID_INPUT);
  });

  it('refuses a date that did not come from toLocalDate', () => {
    expect(addDays('not a date' as LocalDate, 1)._unsafeUnwrapErr()).toEqual(INVALID_INPUT);
  });

  it('moves one day at a time through every month of four centuries', () => {
    let day = localDate('1900-01-01');
    const wrongSteps: string[] = [];
    for (let i = 0; i < 146097; i += 1) {
      const next = addDays(day, 1)._unsafeUnwrap();
      if (compareLocalDates(day, next) >= 0 || toLocalDate(next).isErr()) {
        wrongSteps.push(`${day} → ${next}`);
      }
      day = next;
    }

    expect(wrongSteps).toEqual([]);
    expect(day).toBe('2300-01-01');
  });

  it('comes back to the same day after adding then removing days', () => {
    fc.assert(
      fc.property(fc.integer({ min: -100000, max: 100000 }), (days) => {
        const start = localDate('2026-12-18');
        const there = addDays(start, days)._unsafeUnwrap();

        expect(addDays(there, -days)._unsafeUnwrap()).toBe(start);
      }),
    );
  });
});

describe('monthOf', () => {
  it('keeps the year and the month', () => {
    expect(monthOf(localDate('2026-12-18'))).toBe('2026-12');
  });
});
