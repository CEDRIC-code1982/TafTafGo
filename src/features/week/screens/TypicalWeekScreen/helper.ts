import type { TypicalDayItem } from './types';
import { FR } from '../../../../locales';
import {
  DomainErrorCode,
  type DayStatus,
  type TypicalWeek,
  type WeekError,
} from '@taftafgo/domain/types';

const FIRST_WEEKDAY = 1;

/** Monday to Friday, each with its choice. */
export const toTypicalDayItems = (typicalWeek: TypicalWeek): TypicalDayItem[] =>
  FR.typicalWeek.days.map((label, i) => ({
    weekday: i + FIRST_WEEKDAY,
    label,
    selectedStatus: typicalWeek[i] ?? null,
  }));

/** The typical week with one day changed: the choice it already has clears it. */
export const toggleDayStatus = (
  typicalWeek: TypicalWeek,
  weekday: number,
  status: DayStatus,
): TypicalWeek =>
  typicalWeek.map((current, i) => {
    if (i + FIRST_WEEKDAY !== weekday) {
      return current;
    }

    return current === status ? null : status;
  });

export const toSaveErrorMessage = (error: WeekError): string =>
  error.code === DomainErrorCode.OFFLINE ? FR.typicalWeek.offline : FR.typicalWeek.unexpected;
