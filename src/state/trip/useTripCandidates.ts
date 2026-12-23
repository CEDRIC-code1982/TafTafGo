import { skipToken, useQuery, type UseQueryResult } from '@tanstack/react-query';

import { TRIPS_QUERY_KEY } from './useTrips';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { TripCandidate, TripError, TripId } from '@taftafgo/domain/types';

/**
 * The colleagues the driver may count aboard a trip although they had not taken a seat. The query
 * waits for the trip, and its key starts like the ones of the trips: a change to a trip, which may
 * free or take a colleague, loads the candidates again too.
 */
export const useTripCandidates = (
  tripId: TripId | undefined,
): UseQueryResult<TripCandidate[], TripError> => {
  const services = useServices();

  const queryFn =
    tripId === undefined
      ? skipToken
      : () => toQueryPromise(services.tripService.listCandidates(tripId));

  return useQuery<TripCandidate[], TripError>({
    queryKey: [...TRIPS_QUERY_KEY, 'candidates', tripId],
    queryFn,
    networkMode: 'always',
  });
};
