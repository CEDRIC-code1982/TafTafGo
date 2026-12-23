import { useState } from 'react';

import { FR, formatDayInSentence, formatDayLabel } from '../../../../../locales';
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
import { toActionErrorMessage, toTodayContent } from '../helper';
import type { TodayViewModel } from '../types';
import type { LocalDate } from '@taftafgo/domain/types';

/**
 * Logic of the screen of the day: who drives today, in every group of the signed-in user, and
 * taking or giving up a seat. The day is read in the device's time zone. `proposedDate` is the
 * day of a trip the user just offered, which the screen confirms.
 */
export const useTodayViewModel = (proposedDate?: LocalDate): TodayViewModel => {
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
  const pendingAction = join.isPending ? join : leave;
  const pendingTripId = pendingAction.isPending ? (pendingAction.variables ?? null) : null;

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

  const handleJoin = (tripId: string) => {
    const trip = findTrip(tripId);
    if (trip !== undefined) {
      join.mutate(trip.id);
    }
  };

  const handleLeave = (tripId: string) => {
    const trip = findTrip(tripId);
    if (trip !== undefined) {
      leave.mutate(trip.id);
    }
  };

  const dayLabel = today.data === undefined ? null : formatDayLabel(today.data);
  const proposedMessage =
    proposedDate === undefined ? null : FR.today.proposed(formatDayInSentence(proposedDate));

  return {
    dayLabel,
    state,
    actionError,
    proposedMessage,
    pendingTripId,
    isRefreshing,
    isSigningOut: signOut.isPending,
    onRefresh: handleRefresh,
    onJoin: handleJoin,
    onLeave: handleLeave,
    onSignOut: () => signOut.mutate(),
  };
};
