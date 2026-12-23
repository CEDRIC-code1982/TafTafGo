import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { TRIPS_QUERY_KEY } from './useTrips';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { TripError, TripId } from '@taftafgo/domain/types';

/**
 * Takes a seat on a trip, there and back. The mutation stays pending until the trips are loaded
 * again, so that the button keeps spinning until the card shows the new passenger. The trips are
 * loaded again on a failure too: a car that just filled up must show it.
 */
export const useJoinTrip = (): UseMutationResult<void, TripError, TripId> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, TripError, TripId>({
    mutationFn: (tripId) => toQueryPromise(services.tripService.joinTrip(tripId)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
  });
};
