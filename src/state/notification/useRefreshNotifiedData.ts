import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useCallback } from 'react';

import { CLOSED_MONTHS_QUERY_KEY } from '../settlement/useClosedMonths';
import { MONTH_TRIPS_QUERY_KEY } from '../settlement/useMonthTrips';
import { OPEN_MONTHS_QUERY_KEY } from '../settlement/useOpenMonths';
import { TRIPS_QUERY_KEY } from '../trip/useTrips';
import { DAY_PLANS_QUERY_KEY } from '../week/useDayPlans';
import { NotificationScreen } from '@taftafgo/domain/types';

/** What each screen a notification leads to shows. */
const SCREEN_QUERY_KEYS: Record<NotificationScreen, readonly QueryKey[]> = {
  [NotificationScreen.DAY]: [TRIPS_QUERY_KEY, DAY_PLANS_QUERY_KEY],
  [NotificationScreen.BALANCES]: [
    CLOSED_MONTHS_QUERY_KEY,
    OPEN_MONTHS_QUERY_KEY,
    MONTH_TRIPS_QUERY_KEY,
  ],
};

/**
 * Loads again what a notification is about. It says that something has just changed: the screen
 * it opens may already be there, with the data from before the change.
 */
export const useRefreshNotifiedData = (): ((screen: NotificationScreen) => void) => {
  const queryClient = useQueryClient();

  return useCallback(
    (screen: NotificationScreen) => {
      for (const queryKey of SCREEN_QUERY_KEYS[screen]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
    [queryClient],
  );
};
