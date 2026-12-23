import type { DayContent } from './types';
import { FR } from '../../../../locales';
import { hasLeft, toTodayContent } from '../../../today';
import { findMyTrip, isDayPast } from '../../helper';
import type { WeekData } from '../../types';
import {
  DomainErrorCode,
  WeekErrorCode,
  type LocalDate,
  type TripOverview,
  type WeekError,
} from '@taftafgo/domain/types';

const toLockedNote = (
  isPast: boolean,
  currentTime: number,
  myTrip?: TripOverview,
): string | null => {
  if (isPast) {
    return FR.day.pastNote;
  }
  if (myTrip === undefined) {
    return null;
  }
  if (hasLeft(myTrip, currentTime)) {
    return FR.day.leftNote;
  }

  return myTrip.driver.isMe ? FR.day.drivingNote : FR.day.ridingNote;
};

/** One day of the loaded weeks: its cars, and the plan while no trip settles it. */
export const toDayContent = (
  date: LocalDate,
  data: WeekData,
  today: LocalDate,
  currentTime: number,
): DayContent => {
  const isPast = isDayPast(date, today);
  const myTrip = findMyTrip(data.trips, date);
  const dayTrips = data.trips.filter((trip) => trip.date === date);

  return {
    selectedStatus: data.dayPlans.find((plan) => plan.date === date)?.status ?? null,
    lockedNote: toLockedNote(isPast, currentTime, myTrip),
    sections: toTodayContent(dayTrips, currentTime).sections,
    canPropose: !isPast && myTrip === undefined,
  };
};

/** Why the plan of the day was not saved, in the words of the user. */
export const toPlanErrorMessage = (error: WeekError): string => {
  switch (error.code) {
    case WeekErrorCode.DAY_PAST:
      return FR.day.pastNote;
    case WeekErrorCode.ALREADY_DRIVING:
      return FR.day.alreadyDriving;
    case WeekErrorCode.ALREADY_RIDING:
      return FR.day.alreadyRiding;
    case DomainErrorCode.OFFLINE:
      return FR.day.offline;
    default:
      return FR.day.unexpected;
  }
};
