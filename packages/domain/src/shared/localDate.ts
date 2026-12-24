import { err, ok, type Result } from 'neverthrow';

import { DomainErrorCode, type DomainError, type LocalDate, type LocalMonth } from './types';

const LOCAL_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MIN_YEAR = 1;
const MAX_YEAR = 9999;
const DAYS_PER_WEEK = 7;
const DAYS_PER_ERA = 146097;
// Days from 0000-03-01 to 1970-01-01 in the proleptic Gregorian calendar.
const EPOCH_SHIFT_DAYS = 719468;

interface CivilDate {
  year: number;
  month: number;
  day: number;
}

const isLeapYear = (year: number): boolean =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

const getDaysInMonth = (year: number, month: number): number => {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }

  return 31;
};

const formatLocalDate = (date: CivilDate): LocalDate => {
  const year = String(date.year).padStart(4, '0');
  const month = String(date.month).padStart(2, '0');
  const day = String(date.day).padStart(2, '0');

  return `${year}-${month}-${day}` as LocalDate;
};

const parseCivilDate = (value: string): CivilDate | null => {
  const match = LOCAL_DATE_PATTERN.exec(value);
  if (match === null) {
    return null;
  }
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  const isValid =
    date.year >= MIN_YEAR &&
    date.month >= 1 &&
    date.month <= 12 &&
    date.day >= 1 &&
    date.day <= getDaysInMonth(date.year, date.month);

  return isValid ? date : null;
};

/**
 * Day number since 1970-01-01, after H. Hinnant's "days_from_civil": pure
 * integer arithmetic, so no Date object nor time zone gets involved.
 */
const toDayNumber = (date: CivilDate): number => {
  const year = date.month <= 2 ? date.year - 1 : date.year;
  const era = Math.floor(year / 400);
  const yearOfEra = year - era * 400;
  const shiftedMonth = date.month > 2 ? date.month - 3 : date.month + 9;
  const dayOfYear = Math.floor((153 * shiftedMonth + 2) / 5) + date.day - 1;
  const dayOfEra =
    yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear;

  return era * DAYS_PER_ERA + dayOfEra - EPOCH_SHIFT_DAYS;
};

/** Inverse of toDayNumber, after H. Hinnant's "civil_from_days". */
const fromDayNumber = (dayNumber: number): CivilDate => {
  const shiftedDays = dayNumber + EPOCH_SHIFT_DAYS;
  const era = Math.floor(shiftedDays / DAYS_PER_ERA);
  const dayOfEra = shiftedDays - era * DAYS_PER_ERA;
  const yearOfEra = Math.floor(
    (dayOfEra -
      Math.floor(dayOfEra / 1460) +
      Math.floor(dayOfEra / 36524) -
      Math.floor(dayOfEra / 146096)) /
      365,
  );
  const dayOfYear =
    dayOfEra - (365 * yearOfEra + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100));
  const shiftedMonth = Math.floor((5 * dayOfYear + 2) / 153);
  const day = dayOfYear - Math.floor((153 * shiftedMonth + 2) / 5) + 1;
  const month = shiftedMonth < 10 ? shiftedMonth + 3 : shiftedMonth - 9;
  const year = yearOfEra + era * 400 + (month <= 2 ? 1 : 0);

  return { year, month, day };
};

/** Creates a calendar day from 'YYYY-MM-DD'; refuses any day the calendar does not have. */
export const toLocalDate = (value: string): Result<LocalDate, DomainError> => {
  const date = parseCivilDate(value);
  if (date === null) {
    return err({ code: DomainErrorCode.INVALID_INPUT });
  }

  return ok(formatLocalDate(date));
};

/** Negative when a is before b, zero when equal, positive when after: fits Array.sort. */
export const compareLocalDates = (a: LocalDate, b: LocalDate): number => {
  if (a === b) {
    return 0;
  }

  // 'YYYY-MM-DD' strings sort like the days they name.
  return a < b ? -1 : 1;
};

/** The day a given number of days after (or before, when negative) a date. */
export const addDays = (date: LocalDate, days: number): Result<LocalDate, DomainError> => {
  const civilDate = parseCivilDate(date);
  if (civilDate === null || !Number.isSafeInteger(days)) {
    return err({ code: DomainErrorCode.INVALID_INPUT });
  }
  const result = fromDayNumber(toDayNumber(civilDate) + days);
  if (result.year < MIN_YEAR || result.year > MAX_YEAR) {
    return err({ code: DomainErrorCode.INVALID_INPUT });
  }

  return ok(formatLocalDate(result));
};

/** The day of the week, from 1 (Monday) to 7 (Sunday), as ISO 8601 numbers them. */
export const isoWeekdayOf = (date: LocalDate): Result<number, DomainError> => {
  const civilDate = parseCivilDate(date);
  if (civilDate === null) {
    return err({ code: DomainErrorCode.INVALID_INPUT });
  }
  // Day 0, 1970-01-01, was a Thursday; the remainder is negative before it.
  const daysSinceMonday = (toDayNumber(civilDate) + 3) % DAYS_PER_WEEK;

  return ok(((daysSinceMonday + DAYS_PER_WEEK) % DAYS_PER_WEEK) + 1);
};

/** The month a day belongs to, 'YYYY-MM'. */
export const monthOf = (date: LocalDate): LocalMonth => date.slice(0, 7) as LocalMonth;
