import type { UseQueryResult } from '@tanstack/react-query';

import type {
  ColleagueItem,
  ColleagueListContent,
  SplitSummary,
  ValidateTripContent,
} from './types';
import { getInitial } from '../../../../components/Avatar';
import { FR, formatMoney, formatNames } from '../../../../locales';
import { ScreenStatus, type ScreenState } from '../../../../types/screenState';
import {
  DomainErrorCode,
  MAX_TRIP_SEATS,
  TripErrorCode,
  type MemberId,
  type TripCandidate,
  type TripCostInput,
  type TripError,
  type TripId,
  type TripOverview,
  type TripShare,
} from '@taftafgo/domain/types';

/** Someone who may have ridden, with the tick the driver gave them. */
export interface RosterMember {
  id: MemberId;
  name: string;
  isAboard: boolean;
  /** Whether the driver added them on this screen: unticked, they leave the list. */
  isAdded: boolean;
}

/** The ticks the driver changed, by member; the others keep their default. */
export type MemberTicks = Readonly<Record<string, boolean>>;

const toName = (firstName: string | null): string => firstName ?? FR.today.formerMember;

/** The trip to validate, as long as the signed-in user drives it and it is not cancelled. */
export const findMyTrip = (
  trips: readonly TripOverview[],
  tripId: TripId,
): TripOverview | undefined =>
  trips.find((trip) => trip.id === tripId && trip.driver.isMe && !trip.isCancelled);

/**
 * Everyone the driver decides about: the people with a seat, ticked at first; the ones already
 * marked absent, unticked at first; then the colleagues added on this screen.
 */
export const toRoster = (
  trip: TripOverview,
  ticks: MemberTicks,
  addedColleagues: readonly TripCandidate[],
): RosterMember[] => {
  const passengers = trip.passengers.map((p) => ({
    id: p.memberId,
    name: toName(p.firstName),
    isAboard: ticks[p.memberId] ?? true,
    isAdded: false,
  }));
  const absentees = trip.absentees.map((a) => ({
    id: a.memberId,
    name: toName(a.firstName),
    isAboard: ticks[a.memberId] ?? false,
    isAdded: false,
  }));
  const known = [...passengers, ...absentees];
  // A colleague added here may have a seat by the time the trip is loaded again.
  const added = addedColleagues
    .filter((c) => !known.some((member) => member.id === c.memberId))
    .map((c) => ({ id: c.memberId, name: toName(c.firstName), isAboard: true, isAdded: true }));

  return [...known, ...added];
};

export const toAboardIds = (roster: readonly RosterMember[]): MemberId[] =>
  roster.filter((member) => member.isAboard).map((member) => member.id);

export const toCostInput = (
  trip: TripOverview,
  roster: readonly RosterMember[],
): TripCostInput => ({
  priceCents: trip.priceCents,
  driverId: trip.driver.memberId,
  passengerIds: toAboardIds(roster),
});

export const isCarFull = (roster: readonly RosterMember[]): boolean =>
  toAboardIds(roster).length >= MAX_TRIP_SEATS;

/**
 * Who owes what to the driver. The shares come from the domain, the driver's first; « chacun » is
 * only said when everyone pays the same, since the driver absorbs the rounding otherwise.
 */
const toSplitSummary = (
  trip: TripOverview,
  roster: readonly RosterMember[],
  shares: readonly TripShare[] | undefined,
): SplitSummary | null => {
  const price = formatMoney(trip.priceCents);
  const names = roster.filter((member) => member.isAboard).map((member) => member.name);
  if (names.length === 0) {
    return { text: FR.today.costTrip(price), explanation: FR.validateTrip.alone };
  }
  const driverShare = shares?.[0];
  const passengerShare = shares?.[1];
  if (shares === undefined || driverShare === undefined || passengerShare === undefined) {
    return null;
  }
  const isEven = driverShare.amountCents === passengerShare.amountCents;
  const myShare = formatMoney(driverShare.amountCents);
  const share = formatMoney(passengerShare.amountCents);
  const debt =
    names.length === 1
      ? FR.validateTrip.owesMe(formatNames(names), share)
      : FR.validateTrip.oweMe(formatNames(names), share);
  const mine = isEven ? FR.validateTrip.myShare(myShare) : FR.validateTrip.myRoundedShare(myShare);

  return {
    text: FR.today.costSplit(price, shares.length),
    emphasis: isEven ? FR.today.costEach(share) : FR.today.costPerPassenger(share),
    explanation: `${debt} ${mine}`,
  };
};

export const toValidateTripContent = (
  trip: TripOverview,
  roster: readonly RosterMember[],
  shares: readonly TripShare[] | undefined,
): ValidateTripContent => {
  const isFull = isCarFull(roster);
  // « Inscrits » no longer holds once the driver decided who rode, or added someone.
  const isListAsRegistered = trip.validation === null && !roster.some((member) => member.isAdded);

  return {
    sectionTitle: isListAsRegistered ? FR.validateTrip.registered : FR.validateTrip.passengers,
    driverInitial: getInitial(trip.driver.firstName),
    attendees: roster.map((member) => ({
      id: member.id,
      name: member.name,
      initial: getInitial(member.name),
      isAboard: member.isAboard,
      note: member.isAboard ? null : FR.validateTrip.absent,
      isDisabled: isFull && !member.isAboard,
    })),
    isCarFull: isFull,
    split: toSplitSummary(trip, roster, shares),
  };
};

/**
 * The state of the screen from the one of the trips of that day. Null content means that the trip
 * is not among them: it was cancelled, or is not the user's to validate.
 */
export const toContentState = <E>(
  state: ScreenState<unknown, E>,
  content: ValidateTripContent | null,
): ScreenState<ValidateTripContent, E> => {
  if (state.status === ScreenStatus.LOADING) {
    return state;
  }
  if (state.status === ScreenStatus.ERROR) {
    const cache =
      state.cache === null || content === null
        ? null
        : { data: content, cachedAt: state.cache.cachedAt };

    return { ...state, cache };
  }
  if (content === null) {
    return { status: ScreenStatus.EMPTY };
  }

  return { status: ScreenStatus.READY, data: content };
};

/** The colleagues still to add; the ones the server says are taken that day cannot be picked. */
export const toColleagueList = (
  candidates: Pick<UseQueryResult<TripCandidate[], TripError>, 'data' | 'isError'>,
  roster: readonly RosterMember[],
): ColleagueListContent => {
  if (candidates.data === undefined) {
    const notice = candidates.isError
      ? FR.validateTrip.colleaguesError
      : FR.validateTrip.colleaguesLoading;

    return { items: [], notice };
  }
  const isFull = isCarFull(roster);
  const items = candidates.data
    .filter((c) => !roster.some((member) => member.id === c.memberId))
    .map((c): ColleagueItem => ({
      id: c.memberId,
      name: toName(c.firstName),
      initial: getInitial(c.firstName),
      note: c.isAvailable ? null : FR.validateTrip.colleagueUnavailable,
      isDisabled: !c.isAvailable || isFull,
    }));

  return { items, notice: items.length === 0 ? FR.validateTrip.noColleague : null };
};

/** Why the server refused to validate, correct or cancel the trip. */
export const toValidationErrorMessage = (error: TripError | null): string | null => {
  if (error === null) {
    return null;
  }
  switch (error.code) {
    case DomainErrorCode.NOT_FOUND:
    case TripErrorCode.TRIP_CANCELLED:
      return FR.validateTrip.tripGone;
    case DomainErrorCode.FORBIDDEN:
      return FR.validateTrip.forbidden;
    case TripErrorCode.TRIP_NOT_LEFT:
      return FR.validateTrip.notLeft;
    case TripErrorCode.MONTH_CLOSED:
      return FR.validateTrip.monthClosed;
    case TripErrorCode.VALIDATION_CHANGED:
      return FR.validateTrip.validationChanged;
    case TripErrorCode.PASSENGERS_CHANGED:
    case TripErrorCode.PASSENGER_JOINED:
      return FR.validateTrip.passengersChanged;
    case TripErrorCode.PRICE_CHANGED:
      return FR.validateTrip.priceChanged;
    case TripErrorCode.TOO_MANY_PARTICIPANTS:
      return FR.validateTrip.carFull;
    case TripErrorCode.PASSENGER_NOT_ADDABLE:
      return FR.validateTrip.colleagueNotAddable;
    case TripErrorCode.PASSENGER_BUSY:
      return FR.validateTrip.colleagueBusy;
    case TripErrorCode.PASSENGER_LEFT:
      return FR.validateTrip.colleagueLeft;
    case TripErrorCode.TRIP_VALIDATED:
      return FR.validateTrip.alreadyValidated;
    case DomainErrorCode.OFFLINE:
      return FR.validateTrip.offline;
    default:
      return FR.validateTrip.unexpected;
  }
};
