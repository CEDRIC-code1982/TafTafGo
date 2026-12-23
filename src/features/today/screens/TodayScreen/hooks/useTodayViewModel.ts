import { useState } from 'react';

import { formatDayLabel } from '../../../../../locales';
import {
  mapScreenState,
  toScreenState,
  useJoinTrip,
  useLeaveTrip,
  useSignOut,
  useToday,
  useTrips,
} from '../../../../../state';
import { ScreenStatus } from '../../../../../types/screenState';
import type { TripChange } from '../../../../../types/tripChange';
import { toActionErrorMessage, toConfirmation, toTodayContent } from '../helper';
import type { TodayViewModel } from '../types';
import type { LocalDate } from '@taftafgo/domain/types';

interface TodayViewModelParams {
  /** What the user just did with their own trip, which the screen confirms. */
  tripChange?: TripChange;
  /** Opens the trip the user drives that day, to change or cancel it. */
  onEditTrip: (date: LocalDate) => void;
}

/**
 * Logic of the screen of the day: who drives today, in every group of the signed-in user, and
 * taking or giving up a seat. The day is read in the device's time zone.
 */
export const useTodayViewModel = (params: TodayViewModelParams): TodayViewModel => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = useToday(timeZone);
  const period = today.data === undefined ? undefined : { from: today.data, to: today.data };
  const trips = useTrips(period);
  const join = useJoinTrip();
  const leave = useLeaveTrip();
  const signOut = useSignOut();

  const todayState = toScreenState(today, () => false);
  const state =
    todayState.status === ScreenStatus.ERROR
      ? { ...todayState, cache: null }
      : mapScreenState(
          toScreenState(trips, (data) => data.length === 0),
          toTodayContent,
        );

  // The message of the action tapped last, once it failed.
  const lastAction = join.submittedAt >= leave.submittedAt ? join : leave;
  const actionError = lastAction.error === null ? null : toActionErrorMessage(lastAction.error);
  const joiningTripId = join.isPending ? join.variables.tripId : null;
  const leavingTripId = leave.isPending ? leave.variables : null;
  const pendingTripId = joiningTripId ?? leavingTripId;

  const findTrip = (tripId: string) => trips.data?.find((trip) => trip.id === tripId);

  // The day is read again too, in case midnight passed; the trips only once the day is known,
  // since their query waits for it.
  const handleRefresh = () => {
    const refetches = period === undefined ? [today.refetch()] : [today.refetch(), trips.refetch()];
    setIsRefreshing(true);
    Promise.all(refetches)
      .finally(() => setIsRefreshing(false))
      .catch(() => undefined);
  };

  // The price goes along: it is the one on the card the user has just tapped.
  const handleJoin = (tripId: string) => {
    const trip = findTrip(tripId);
    if (trip !== undefined) {
      join.mutate({ tripId: trip.id, priceCents: trip.priceCents });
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

  const dayLabel = today.data === undefined ? null : formatDayLabel(today.data);
  const confirmation = params.tripChange === undefined ? null : toConfirmation(params.tripChange);

  return {
    dayLabel,
    state,
    actionError,
    confirmation,
    pendingTripId,
    isRefreshing,
    isSigningOut: signOut.isPending,
    onRefresh: handleRefresh,
    onJoin: handleJoin,
    onLeave: handleLeave,
    onEdit: handleEdit,
    onSignOut: () => signOut.mutate(),
  };
};
