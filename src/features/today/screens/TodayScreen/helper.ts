import type { TodayContent, TripSection } from './types';
import { ChipVariant } from '../../../../components/Chip';
import { FR, formatDayInSentence, formatMoney } from '../../../../locales';
import { TripChangeKind, type TripChange } from '../../../../types/tripChange';
import {
  TripAction,
  type TripCardItem,
  type TripCost,
  type TripMember,
} from '../../components/TripCard';
import {
  DomainErrorCode,
  TripErrorCode,
  type TripError,
  type TripOverview,
  type TripParticipant,
} from '@taftafgo/domain/types';

// Shown in place of the initial of a member who deleted their account.
const UNKNOWN_INITIAL = '?';

const toMember = (participant: TripParticipant): TripMember => {
  const name = participant.firstName ?? FR.today.formerMember;
  const initial =
    participant.firstName === null
      ? UNKNOWN_INITIAL
      : participant.firstName.charAt(0).toLocaleUpperCase('fr-FR');

  return { id: participant.memberId, initial, name };
};

/**
 * The cost line. Aboard, the signed-in user sees the split: « 8,00 € ÷ 4 = 2,00 € chacun » when
 * everyone pays the same, « par passager » when the driver absorbs the rounding. Otherwise, or
 * while the driver rides alone, only the price: « 8,00 € le trajet ». Nobody pays for a cancelled
 * trip.
 */
const toCost = (trip: TripOverview): TripCost => {
  if (trip.isCancelled) {
    return { text: FR.today.cancelledCost };
  }
  const price = formatMoney(trip.priceCents);
  if (!trip.isMeAboard || trip.split === null) {
    return { text: FR.today.costTrip(price) };
  }
  const share = formatMoney(trip.split.passengerShareCents);
  const emphasis = trip.split.isEven ? FR.today.costEach(share) : FR.today.costPerPassenger(share);

  return { text: FR.today.costSplit(price, trip.split.participantCount), emphasis };
};

const toAction = (trip: TripOverview): TripAction => {
  if (trip.isCancelled) {
    return TripAction.NONE;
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

const toActionLabel = (action: TripAction, driverName: string): string => {
  if (action === TripAction.JOIN) {
    return FR.today.joinLabel(driverName);
  }
  if (action === TripAction.LEAVE) {
    return FR.today.leaveLabel(driverName);
  }
  if (action === TripAction.EDIT) {
    return FR.today.editLabel;
  }

  return '';
};

const toSeatsLabel = (trip: TripOverview): string | null => {
  // A validated trip offers no seat any more, which does not mean that its car was full.
  if (trip.isCancelled || trip.validation !== null) {
    return null;
  }

  return trip.freeSeats > 0 ? FR.today.freeSeats(trip.freeSeats) : FR.today.full;
};

/** A trip as its card shows it, every label formatted. */
export const toTripCardItem = (trip: TripOverview): TripCardItem => {
  const driver = toMember(trip.driver);
  const action = toAction(trip);
  const title = trip.driver.isMe ? FR.today.meDriving : FR.today.driving(driver.name);

  return {
    id: trip.id,
    title,
    times: FR.today.times(trip.departureTime, trip.returnTime),
    driver,
    isMine: trip.isMeAboard && !trip.isCancelled,
    chip: toChip(trip),
    passengers: trip.passengers.map(toMember),
    freeSeatCount: trip.freeSeats,
    seatsLabel: toSeatsLabel(trip),
    cost: toCost(trip),
    action,
    actionLabel: toActionLabel(action, driver.name),
  };
};

/**
 * The trips of the day grouped by group, in the order the server sorted them. Group names head
 * the sections only when the user rides with more than one group that day. A cancelled trip keeps
 * its card but is no longer a car of the day.
 */
export const toTodayContent = (trips: TripOverview[]): TodayContent => {
  const sections: TripSection[] = [];
  let carCount = 0;
  let freeSeatCount = 0;
  for (const trip of trips) {
    carCount += trip.isCancelled ? 0 : 1;
    freeSeatCount += trip.freeSeats;
    const section = sections.find((s) => s.id === trip.groupId);
    if (section === undefined) {
      sections.push({ id: trip.groupId, title: trip.groupName, trips: [toTripCardItem(trip)] });
    } else {
      section.trips.push(toTripCardItem(trip));
    }
  }
  const hasSeveralGroups = sections.length > 1;

  return {
    subtitle: FR.today.subtitle(carCount, freeSeatCount),
    sections: sections.map((s) => ({ ...s, title: hasSeveralGroups ? s.title : null })),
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
