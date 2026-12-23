import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { TRIPS_QUERY_KEY } from './useTrips';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { TripError, TripId, TripTerms } from '@taftafgo/domain/types';

export interface TripUpdate {
  tripId: TripId;
  terms: TripTerms;
}

/**
 * Changes a trip the signed-in user drives. The mutation stays pending until the trips are loaded
 * again, so that the day shows the change as soon as the form closes. The trips are loaded again
 * on a failure too: a passenger who just got in locks the price, and the form must show it.
 */
export const useUpdateTrip = (): UseMutationResult<void, TripError, TripUpdate> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, TripError, TripUpdate>({
    mutationFn: (update) =>
      toQueryPromise(services.tripService.updateTrip(update.tripId, update.terms)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
  });
};
