import type { TodayContent, TripSection } from './types';
import { FR, formatDayInSentence, formatDayLabel, formatNames } from '../../../../locales';
import type { TripPeriod } from '../../../../state';
import { TripChangeKind, type TripChange } from '../../../../types/tripChange';
import type { TripCardItem } from '../../components/TripCard';
import { isMeAbsent, toTripCardItem } from '../../tripCardItem';
import {
  addDays,
  compareLocalDates,
  MAX_TRIP_PERIOD_DAYS,
  type LocalDate,
  type Presence,
  type TripOverview,
} from '@taftafgo/domain/types';

const RECENT_SECTION_ID = 'recent';

/**
 * The trips of the day grouped by group, in the order the server sorted them. Group names head
 * the sections only when the user rides with more than one group that day. A cancelled trip keeps
 * its card but is no longer a car of the day; the seats of a car that has left are no longer free.
 */
export const toTodayContent = (trips: TripOverview[], currentTime: number): TodayContent => {
  const sections: TripSection[] = [];
  let carCount = 0;
  let freeSeatCount = 0;
  for (const trip of trips) {
    const item = toTripCardItem(trip, currentTime);
    carCount += trip.isCancelled ? 0 : 1;
    freeSeatCount += item.freeSeatCount;
    const section = sections.find((s) => s.id === trip.groupId);
    if (section === undefined) {
      sections.push({ id: trip.groupId, title: trip.groupName, trips: [item] });
    } else {
      section.trips.push(item);
    }
  }
  const hasSeveralGroups = sections.length > 1;

  return {
    subtitle: FR.today.subtitle(carCount, freeSeatCount),
    sections: sections.map((s) => ({ ...s, title: hasSeveralGroups ? s.title : null })),
  };
};

/** « 7 collègues au bureau »: null while nobody is expected or the presence is not known. */
export const toPresenceLabel = (presence: Presence | undefined): string | null => {
  const colleagueCount = presence?.colleagueCount ?? 0;

  return colleagueCount === 0 ? null : FR.today.colleaguesAtOffice(colleagueCount);
};

/**
 * « Nora est au bureau mais n’a pas encore de place. » The notice only names people: a colleague
 * without a first name, who deleted their account, is left out. Null when no name remains.
 */
export const toUnseatedNotice = (presence: Presence | undefined): string | null => {
  const colleagues = presence?.unseatedColleagues ?? [];
  const names = colleagues.map((c) => c.firstName).filter((name) => name !== null);

  return names.length === 0 ? null : FR.today.unseated(formatNames(names), names.length);
};

/** The days « Derniers trajets » covers: as many as one request may ask for, up to yesterday. */
export const toRecentPeriod = (today: LocalDate): TripPeriod | undefined => {
  const from = addDays(today, -MAX_TRIP_PERIOD_DAYS).unwrapOr(undefined);
  const to = addDays(today, -1).unwrapOr(undefined);

  return from === undefined || to === undefined ? undefined : { from, to };
};

const isToValidate = (trip: TripOverview): boolean => trip.driver.isMe && trip.validation === null;

/** A trip of another day: its card is in the past and says which day it was. */
const toRecentCardItem = (trip: TripOverview, currentTime: number): TripCardItem => {
  const item = toTripCardItem(trip, currentTime);
  const title = trip.driver.isMe ? FR.today.meDroveTitle : FR.today.droveTitle(item.driver.name);
  const day = formatDayLabel(trip.date);

  return { ...item, title, times: FR.today.recentTimes(day, trip.departureTime, trip.returnTime) };
};

/**
 * « Derniers trajets »: the trips the signed-in user drove, rode in or missed, those they still
 * have to validate first, then the most recent ones. The cars of the others and the cancelled
 * trips stay out: nothing is owed for them. Null when none is left.
 */
export const toRecentSection = (trips: TripOverview[], currentTime: number): TripSection | null => {
  const myTrips = trips.filter((t) => !t.isCancelled && (t.isMeAboard || isMeAbsent(t)));
  if (myTrips.length === 0) {
    return null;
  }
  const latestTrips = [...myTrips].sort((a, b) => compareLocalDates(b.date, a.date));
  const sortedTrips = [
    ...latestTrips.filter(isToValidate),
    ...latestTrips.filter((t) => !isToValidate(t)),
  ];

  return {
    id: RECENT_SECTION_ID,
    title: FR.today.recentTitle,
    trips: sortedTrips.map((t) => toRecentCardItem(t, currentTime)),
  };
};

/** « Trajet proposé pour lundi 21 décembre. »: what the user just did with their own trip. */
export const toConfirmation = (change: TripChange): string => {
  const day = formatDayInSentence(change.date);
  switch (change.kind) {
    case TripChangeKind.PROPOSED:
      return FR.today.tripProposed(day);
    case TripChangeKind.UPDATED:
      return FR.today.tripUpdated(day);
    case TripChangeKind.CANCELLED:
      return FR.today.myTripCancelled(day);
    case TripChangeKind.VALIDATED:
      return FR.today.tripValidated(day);
    case TripChangeKind.CORRECTED:
      return FR.today.tripCorrected(day);
  }
};
