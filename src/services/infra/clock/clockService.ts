import { Result, err } from 'neverthrow';

import type { ClockServiceParams } from './types';
import { DomainErrorCode, toLocalDate, type Clock } from '@taftafgo/domain/types';

const readDateParts = (now: Date, timeZone: string): Intl.DateTimeFormatPart[] =>
  new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

/**
 * Implements the Clock port with Intl: the day it is now in the given IANA
 * time zone, whatever the time zone of the device.
 */
export const createClockService = (params: ClockServiceParams = {}): Clock => {
  const getNow = params.getNow ?? (() => new Date());
  // Intl throws a RangeError on an unknown time zone; the zone comes from the
  // server, so an unknown one is unexpected rather than a user input error.
  const readDatePartsSafely = Result.fromThrowable(readDateParts, () => ({
    code: DomainErrorCode.UNEXPECTED,
  }));

  const today: Clock['today'] = (timeZone) =>
    readDatePartsSafely(getNow(), timeZone).andThen((parts) => {
      const findPart = (type: Intl.DateTimeFormatPartTypes) =>
        parts.find((part) => part.type === type)?.value;
      const year = findPart('year');
      const month = findPart('month');
      const day = findPart('day');
      if (year === undefined || month === undefined || day === undefined) {
        return err({ code: DomainErrorCode.UNEXPECTED });
      }

      return toLocalDate(`${year}-${month}-${day}`);
    });

  return { today };
};
