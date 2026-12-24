import { formatOfMonth, FR } from '../../../../../locales';
import { mapScreenState, toScreenState, useMonthTrips } from '../../../../../state';
import { toMonthTripsContent } from '../helper';
import type { MonthTripsViewModel } from '../types';
import type { GroupId, LocalMonth } from '@taftafgo/domain/types';

/** Prepares my trips of a month of a group for their screen. */
export const useMonthTripsViewModel = (
  groupId: GroupId,
  month: LocalMonth,
): MonthTripsViewModel => {
  const monthTrips = useMonthTrips(groupId, month);
  const state = toScreenState(monthTrips, (data) => data.trips.length === 0);

  return {
    title: FR.monthTrips.title(formatOfMonth(month)),
    state: mapScreenState(state, toMonthTripsContent),
  };
};
