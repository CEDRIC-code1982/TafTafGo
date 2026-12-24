import type { WeekOption } from './types';
import { FR } from '../../locales';
import {
  compareLocalDates,
  WorkWeekId,
  type LocalDate,
  type WorkWeek,
} from '@taftafgo/domain/types';

/** The weeks that still have a day to come, today included: on a Saturday, only the next one. */
export const keepComingWeeks = (weeks: WorkWeek[], today: LocalDate): WorkWeek[] =>
  weeks.filter((week) => week.dates.some((date) => compareLocalDates(date, today) >= 0));

/** The weeks as the picker shows them. */
export const toWeekOptions = (weeks: WorkWeek[], selectedWeekId?: WorkWeekId): WeekOption[] =>
  weeks.map((week) => ({
    id: week.id,
    label: week.id === WorkWeekId.CURRENT ? FR.week.currentWeek : FR.week.nextWeek,
    isSelected: week.id === selectedWeekId,
  }));
