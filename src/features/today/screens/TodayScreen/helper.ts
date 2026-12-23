import type { TodayContent, TripSection } from './types';
import { getInitial } from '../../../../components/Avatar';
import { ChipVariant } from '../../../../components/Chip';
import { FR, formatDayInSentence, formatDayLabel, formatMoney } from '../../../../locales';
import type { TripPeriod } from '../../../../state';
import { TripChangeKind, type TripChange } from '../../../../types/tripChange';
import {
  TripAction,
  type TripCardItem,
  type TripCost,
  type TripMember,
} from '../../components/TripCard';
import { hasLeft } from '../../helper';
import {
  addDays,
  compareLocalDates,
  DomainErrorCode,
  MAX_TRIP_PERIOD_DAYS,
  TripErrorCode,
  type LocalDate,
  type TripError,
  type TripOverview,
  type TripParticipant,
} from '@taftafgo/domain/types';

const RECENT_SECTION_ID = 'recent';

const toMember = (participant: TripParticipant): TripMember => ({
  id: participant.memberId,
  initial: getInitial(participant.firstName),
  name: participant.firstName ?? FR.today.formerMember,
});

/** Whether the signed-in user had a seat in this car but did not ride, as its driver said. */
const isMeAbsent = (trip: TripOverview): boolean => trip.absentees.some((a) => a.isMe);

/** The cost line of a validated trip: the amount the server booked for the signed-in user. */
const toValidatedCost = (trip: TripOverview): TripCost => {
  if (isMeAbsent(trip)) {
    return { text: FR.today.absent };
  }
  const passengerShareCents = trip.isMeAboard ? trip.validation?.passengerShareCents : null;
  const myShareCents = trip.driver.isMe ? trip.validation?.driverShareCents : passengerShareCents;
  if (myShareCents === null || myShareCents === undefined) {
    return { text: FR.today.validatedTrip(formatMoney(trip.priceCents)) };
  }

  return { text: FR.today.validatedMyShare, emphasis: formatMoney(myShareCents) };
};

/**
 * The cost line. Aboard, the signed-in user sees the split: « 8,00 € ÷ 4 = 2,00 € chacun » when
 * everyone pays the same, « par passager » when the driver absorbs the rounding. Otherwise, or
 * while the driver rides alone, only the price: « 8,00 € le trajet ». Once the trip is validated,
 * their booked share. Nobody pays for a cancelled trip.
 */
const toCost = (trip: TripOverview): TripCost => {
  if (trip.isCancelled) {
    return { text: FR.today.cancelledCost };
  }
  if (trip.validation !== null) {
    return toValidatedCost(trip);
  }
  const price = formatMoney(trip.priceCents);
  if (!trip.isMeAboard || trip.split === null) {
    return { text: FR.today.costTrip(price) };
  }
  const share = formatMoney(trip.split.passengerShareCents);
  const emphasis = trip.split.isEven ? FR.today.costEach(share) : FR.today.costPerPassenger(share);

  return { text: FR.today.costSplit(price, trip.split.participantCount), emphasis };
};

/** After the departure, only the driver has something to do: say who rode, or correct it. */
const toActionOnceLeft = (trip: TripOverview): TripAction => {
  if (!trip.driver.isMe) {
    return TripAction.NONE;
  }

  return trip.validation === null ? TripAction.VALIDATE : TripAction.CORRECT;
};

const toAction = (trip: TripOverview, currentTime: number): TripAction => {
  if (trip.isCancelled) {
    return TripAction.NONE;
  }
  if (hasLeft(trip, currentTime)) {
    return toActionOnceLeft(trip);
  }
  if (trip.driver.isMe) {
    return TripAction.EDIT;
  }
  if (trip.isMeAboard) {
    return TripAction.LEAVE;
  }
  if (trip.freeSeats > 0) {
    return TripAction.JOIN;
  }

  return TripAction.NONE;
};

const toChip = (trip: TripOverview): TripCardItem['chip'] => {
  if (trip.isCancelled) {
    return { label: FR.today.cancelled, variant: ChipVariant.CANCELLED };
  }
  if (trip.driver.isMe) {
    return { label: FR.today.myCar, variant: ChipVariant.DRIVER };
  }
  if (trip.isMeAboard) {
    return { label: FR.today.myCar, variant: ChipVariant.PASSENGER };
  }

  return null;
};

const toActionLabel = (action: TripAction, driverName: string, date: LocalDate): string => {
  switch (action) {
    case TripAction.JOIN:
      return FR.today.joinLabel(driverName);
    case TripAction.LEAVE:
      return FR.today.leaveLabel(driverName);
    case TripAction.EDIT:
      return FR.today.editLabel;
    case TripAction.VALIDATE:
      return FR.today.validateLabel(formatDayInSentence(date));
    case TripAction.CORRECT:
      return FR.today.correctLabel(formatDayInSentence(date));
    case TripAction.NONE:
      return '';
  }
};

const toSeatsLabel = (trip: TripOverview, currentTime: number): string | null => {
  // A trip that has left offers no seat any more, which does not mean that its car was full.
  if (trip.isCancelled || trip.validation !== null || hasLeft(trip, currentTime)) {
    return null;
  }

  return trip.freeSeats > 0 ? FR.today.freeSeats(trip.freeSeats) : FR.today.full;
};

/** What the people of a car that has left are told; nothing to the others. */
const toHint = (trip: TripOverview, driverName: string, currentTime: number): string | null => {
  const isMine = trip.isMeAboard || isMeAbsent(trip);
  if (!isMine || trip.isCancelled || !hasLeft(trip, currentTime)) {
    return null;
  }
  if (trip.driver.isMe) {
    return trip.validation === null ? FR.today.toValidateHint : null;
  }

  return trip.validation === null
    ? FR.today.provisionalHint(driverName)
    : FR.today.disputeHint(driverName);
};

/** A trip as its card shows it, every label formatted. */
export const toTripCardItem = (trip: TripOverview, currentTime: number): TripCardItem => {
  const driver = toMember(trip.driver);
  const action = toAction(trip, currentTime);
  const title = trip.driver.isMe ? FR.today.meDriving : FR.today.driving(driver.name);

  return {
    id: trip.id,
    title,
    times: FR.today.times(trip.departureTime, trip.returnTime),
    driver,
    isMine: trip.isMeAboard && !trip.isCancelled,
    chip: toChip(trip),
    passengers: trip.passengers.map(toMember),
    freeSeatCount: hasLeft(trip, currentTime) ? 0 : trip.freeSeats,
    seatsLabel: toSeatsLabel(trip, currentTime),
    cost: toCost(trip),
    hint: toHint(trip, driver.name, currentTime),
    action,
    actionLabel: toActionLabel(action, driver.name, trip.date),
  };
};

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

/**
 * What to tell after a failed « Monter » or « Me retirer ». A seat already taken or already given
 * up needs no message: the trips are loaded again and the card shows where things stand.
 */
export const toActionErrorMessage = (error: TripError): string | null => {
  switch (error.code) {
    case DomainErrorCode.TRIP_FULL:
      return FR.today.tripFull;
    case TripErrorCode.TRIP_PAST:
      return FR.today.tripPast;
    case TripErrorCode.DEPARTURE_PAST:
    case TripErrorCode.TRIP_VALIDATED:
      return FR.today.departurePast;
    case TripErrorCode.TRIP_CANCELLED:
      return FR.today.tripCancelled;
    case TripErrorCode.PRICE_CHANGED:
      return FR.today.priceChanged;
    case TripErrorCode.ALREADY_DRIVING:
      return FR.today.alreadyDriving;
    case TripErrorCode.ALREADY_RIDING:
      return FR.today.alreadyRiding;
    case DomainErrorCode.OFFLINE:
      return FR.today.offline;
    case TripErrorCode.ALREADY_ON_TRIP:
    case TripErrorCode.NOT_ON_TRIP:
      return null;
    default:
      return FR.today.unexpected;
  }
};
