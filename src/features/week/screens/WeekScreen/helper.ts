import { DayActionKind, type DayAction, type DayRowContent, type DayRowItem } from './types';
import { ChipVariant } from '../../../../components/Chip';
import {
  FR,
  formatDayInSentence,
  formatDayLabel,
  formatDayNumber,
  formatMoney,
  formatShortWeekday,
} from '../../../../locales';
import { hasLeft } from '../../../today';
import { findMyTrip, isDayPast } from '../../helper';
import type { WeekData } from '../../types';
import {
  DayStatus,
  type LocalDate,
  type TripOverview,
  type TypicalWeek,
} from '@taftafgo/domain/types';

const toPlainContent = (title: string): DayRowContent => ({
  title,
  detail: null,
  chip: null,
  action: null,
});

const toMyTripContent = (trip: TripOverview, currentTime: number): DayRowContent => {
  if (trip.driver.isMe) {
    return {
      title: hasLeft(trip, currentTime) ? FR.week.meDrove : FR.week.meDriving,
      detail: FR.week.myPassengers(
        trip.passengers.length,
        trip.seats,
        formatMoney(trip.priceCents),
      ),
      chip: { label: FR.week.driver, variant: ChipVariant.DRIVER },
      action: null,
    };
  }

  return {
    ...toPlainContent(FR.week.riding(trip.driver.firstName ?? FR.today.formerMember)),
    chip: { label: FR.week.passenger, variant: ChipVariant.PASSENGER },
  };
};

const toDriveAction = (date: LocalDate): DayAction => ({
  kind: DayActionKind.PROPOSE,
  label: FR.week.drive,
  accessibilityLabel: FR.week.driveLabel(formatDayInSentence(date)),
});

/** A passenger still without a car: the seats left that day, or why there are none. */
const toSeatSearchContent = (
  date: LocalDate,
  dayTrips: TripOverview[],
  currentTime: number,
): DayRowContent => {
  const cars = dayTrips.filter((trip) => !trip.isCancelled);
  const waitingCars = cars.filter((trip) => !hasLeft(trip, currentTime));
  const freeSeatCount = waitingCars.reduce((count, trip) => count + trip.freeSeats, 0);
  if (freeSeatCount > 0) {
    return {
      title: FR.week.passenger,
      detail: FR.today.freeSeats(freeSeatCount),
      chip: null,
      action: {
        kind: DayActionKind.CHOOSE,
        label: FR.week.choose,
        accessibilityLabel: FR.week.chooseLabel(formatDayInSentence(date)),
      },
    };
  }

  let detail: string = FR.week.allFull;
  if (cars.length === 0) {
    detail = FR.week.nobodyDrives;
  } else if (waitingCars.length === 0) {
    detail = FR.week.allLeft;
  }

  return { title: FR.week.passenger, detail, chip: null, action: toDriveAction(date) };
};

const toPlanContent = (
  date: LocalDate,
  status: DayStatus | null,
  dayTrips: TripOverview[],
  currentTime: number,
): DayRowContent => {
  switch (status) {
    case DayStatus.REMOTE:
      return toPlainContent(FR.week.remote);
    case DayStatus.PASSENGER:
      return toSeatSearchContent(date, dayTrips, currentTime);
    case DayStatus.DRIVER:
      return {
        title: FR.week.driver,
        detail: FR.week.notProposed,
        chip: null,
        action: {
          kind: DayActionKind.PROPOSE,
          label: FR.week.propose,
          accessibilityLabel: FR.week.proposeLabel(formatDayInSentence(date)),
        },
      };
    case null:
      return toPlainContent(FR.week.undecided);
  }
};

/**
 * One row per working day. The trip of the signed-in user wins over what they planned; a day that
 * is over only tells the trip they made, since a plan says nothing about what happened.
 */
export const toDayRows = (
  dates: LocalDate[],
  data: WeekData,
  today: LocalDate,
  currentTime: number,
): DayRowItem[] =>
  dates.map((date) => {
    const isPast = isDayPast(date, today);
    const myTrip = findMyTrip(data.trips, date);
    const dayTrips = data.trips.filter((trip) => trip.date === date);
    const status = data.dayPlans.find((plan) => plan.date === date)?.status ?? null;

    let content = toPlanContent(date, status, dayTrips, currentTime);
    if (myTrip !== undefined) {
      content = toMyTripContent(myTrip, currentTime);
    } else if (isPast) {
      content = toPlainContent(FR.week.noTrip);
    }
    const spokenParts = [formatDayLabel(date), content.title, content.detail];

    return {
      ...content,
      date,
      weekday: formatShortWeekday(date),
      dayNumber: formatDayNumber(date),
      accessibilityLabel: spokenParts.filter((part) => part !== null).join(', '),
      isToday: date === today,
      isPast,
    };
  });

/** « Créer » only once the typical week is known to be blank: it may still be loading. */
export const toTypicalWeekLabel = (typicalWeek?: TypicalWeek): string => {
  const isBlank = typicalWeek !== undefined && typicalWeek.every((status) => status === null);

  return isBlank ? FR.week.createTypicalWeek : FR.week.editTypicalWeek;
};
