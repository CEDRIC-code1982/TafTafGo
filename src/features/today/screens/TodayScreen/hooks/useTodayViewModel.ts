import { useState } from 'react';

import { useCurrentTime } from '../../../../../hooks';
import { formatDayLabel } from '../../../../../locales';
import {
  mapScreenState,
  toScreenState,
  useJoinTrip,
  useLeaveTrip,
  useToday,
  useTodayPresence,
  useTrips,
} from '../../../../../state';
import { ScreenStatus } from '../../../../../types/screenState';
import type { TripChange } from '../../../../../types/tripChange';
import { toActionErrorMessage } from '../../../tripCardItem';
import {
  toConfirmation,
  toPresenceLabel,
  toRecentPeriod,
  toRecentSection,
  toTodayContent,
  toUnseatedNotice,
} from '../helper';
import type { TodayViewModel } from '../types';
import type { LocalDate, Trip } from '@taftafgo/domain/types';

interface TodayViewModelParams {
  /** What the user just did with their own trip, which the screen confirms. */
  tripChange?: TripChange;
  /** Opens the trip the user drives that day, to change or cancel it. */
  onEditTrip: (date: LocalDate) => void;
  /** Opens the trip the user drove, to say who rode or to correct it. */
  onValidateTrip: (trip: Trip) => void;
  /** The user has just got a seat in a car. */
  onSeatTaken: () => void;
}

/**
 * Logic of the screen of the day: who drives today, in every group of the signed-in user, taking
 * or giving up a seat, who is at the office, and their last trips. The day is read in the device's
 * time zone.
 */
export const useTodayViewModel = (params: TodayViewModelParams): TodayViewModel => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const currentTime = useCurrentTime();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = useToday(timeZone);
  const period = today.data === undefined ? undefined : { from: today.data, to: today.data };
  const recentPeriod = today.data === undefined ? undefined : toRecentPeriod(today.data);
  const trips = useTrips(period);
  const recentTrips = useTrips(recentPeriod);
  const presence = useTodayPresence(today.data);
  const join = useJoinTrip();
  const leave = useLeaveTrip();

  const todayState = toScreenState(today, () => false);
  const state =
    todayState.status === ScreenStatus.ERROR
      ? { ...todayState, cache: null }
      : mapScreenState(
          toScreenState(trips, (data) => data.length === 0),
          (data) => toTodayContent(data, currentTime),
        );
  // Below the day, and never in its way: the last trips show up once they are loaded.
  const recentSection = toRecentSection(recentTrips.data ?? [], currentTime);
  // The presence only completes the trips: nothing shows in its place while it is missing.
  const presenceLabel = toPresenceLabel(presence.data);
  const unseatedNotice = toUnseatedNotice(presence.data);

  // The message of the action tapped last, once it failed.
  const lastAction = join.submittedAt >= leave.submittedAt ? join : leave;
  const actionError = lastAction.error === null ? null : toActionErrorMessage(lastAction.error);
  const joiningTripId = join.isPending ? join.variables.tripId : null;
  const leavingTripId = leave.isPending ? leave.variables : null;
  const pendingTripId = joiningTripId ?? leavingTripId;

  const findTrip = (tripId: string) =>
    [...(trips.data ?? []), ...(recentTrips.data ?? [])].find((trip) => trip.id === tripId);

  // The day is read again too, in case midnight passed; the trips and the presence only once the
  // day is known, since their queries wait for it.
  const handleRefresh = () => {
    const refetches: Promise<unknown>[] = [today.refetch()];
    if (period !== undefined) {
      refetches.push(trips.refetch(), presence.refetch());
    }
    if (recentPeriod !== undefined) {
      refetches.push(recentTrips.refetch());
    }
    setIsRefreshing(true);
    Promise.all(refetches)
      .finally(() => setIsRefreshing(false))
      .catch(() => undefined);
  };

  // The price goes along: it is the one on the card the user has just tapped.
  const handleJoin = (tripId: string) => {
    const trip = findTrip(tripId);
    if (trip !== undefined) {
      join.mutate(
        { tripId: trip.id, priceCents: trip.priceCents },
        { onSuccess: () => params.onSeatTaken() },
      );
    }
  };

  const handleLeave = (tripId: string) => {
    const trip = findTrip(tripId);
    if (trip !== undefined) {
      leave.mutate(trip.id);
    }
  };

  const handleEdit = (tripId: string) => {
    const trip = findTrip(tripId);
    if (trip !== undefined) {
      params.onEditTrip(trip.date);
    }
  };

  const handleValidate = (tripId: string) => {
    const trip = findTrip(tripId);
    if (trip !== undefined) {
      params.onValidateTrip(trip);
    }
  };

  const dayLabel = today.data === undefined ? null : formatDayLabel(today.data);
  const confirmation = params.tripChange === undefined ? null : toConfirmation(params.tripChange);

  return {
    dayLabel,
    presenceLabel,
    state,
    unseatedNotice,
    recentSection,
    actionError,
    confirmation,
    pendingTripId,
    isRefreshing,
    onRefresh: handleRefresh,
    onJoin: handleJoin,
    onLeave: handleLeave,
    onEdit: handleEdit,
    onValidate: handleValidate,
  };
};
