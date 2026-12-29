import { formatOfMonth, FR } from '../../../../../locales';
import { mapScreenState, toScreenState, useMonthTrips, useToday } from '../../../../../state';
import { toMonthTripsContent } from '../helper';
import type { MonthTripsViewModel } from '../types';
import type { GroupId, LocalMonth } from '@taftafgo/domain/types';

/** Prepares my trips of a month of a group for their screen. */
export const useMonthTripsViewModel = (
  groupId: GroupId,
  month: LocalMonth,
): MonthTripsViewModel => {
  const monthTrips = useMonthTrips(groupId, month);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = useToday(timeZone);
  const state = toScreenState(monthTrips, (data) => data.trips.length === 0);

  return {
    title: FR.monthTrips.title(formatOfMonth(month, today.data)),
    state: mapScreenState(state, (data) => toMonthTripsContent(data, today.data)),
  };
};
