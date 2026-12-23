import { skipToken, useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { LocalDate, TripError, TripOverview } from '@taftafgo/domain/types';

/** Prefix of the keys of every trip list: a change to one trip reloads them all. */
export const TRIPS_QUERY_KEY = ['trips'] as const;

export interface TripPeriod {
  from: LocalDate;
  to: LocalDate;
}

/**
 * The trips of the signed-in user's groups over a period, ready to show. The query waits for the
 * period, which comes from the clock; like the groups, it runs even offline, so that the screen
 * ends on an error to retry over the cached trips.
 */
export const useTrips = (
  period: TripPeriod | undefined,
): UseQueryResult<TripOverview[], TripError> => {
  const services = useServices();

  const queryFn =
    period === undefined
      ? skipToken
      : () => toQueryPromise(services.tripService.listTrips(period.from, period.to));

  return useQuery<TripOverview[], TripError>({
    queryKey: [...TRIPS_QUERY_KEY, period?.from, period?.to],
    queryFn,
    networkMode: 'always',
  });
};
