import { formatOfMonth, FR } from '../../../../../locales';
import {
  mapScreenState,
  toScreenState,
  useCanCreateStatement,
  useMonthTrips,
  useToday,
} from '../../../../../state';
import { ScreenStatus } from '../../../../../types/screenState';
import { toMonthTripsContent } from '../helper';
import type { MonthTripsViewModel } from '../types';
import type { GroupId, LocalMonth } from '@taftafgo/domain/types';

/** Prepares my trips of a month of a group for their screen. */
export const useMonthTripsViewModel = (
  groupId: GroupId,
  month: LocalMonth,
): MonthTripsViewModel => {
  const monthTrips = useMonthTrips(groupId, month);
  const statement = useCanCreateStatement(groupId, month);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = useToday(timeZone);
  const state = mapScreenState(
    toScreenState(monthTrips, (data) => data.trips.length === 0),
    (data) => toMonthTripsContent(data, today.data),
  );

  // Both fail together offline: the trips would otherwise come back without their statement.
  const withStatementRetry = (failed: typeof state): typeof state => {
    if (failed.status !== ScreenStatus.ERROR || !statement.isError) {
      return failed;
    }

    return {
      ...failed,
      retry: () => {
        failed.retry();
        statement.refetch().catch(() => undefined);
      },
    };
  };

  return {
    title: FR.monthTrips.title(formatOfMonth(month, today.data)),
    state: withStatementRetry(state),
    // A failed check keeps the answer of the cache: it is not trusted, creating needs the network.
    canCreateStatement: statement.data === true && !statement.isError,
  };
};
