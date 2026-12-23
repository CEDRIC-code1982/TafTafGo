import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { TRIPS_QUERY_KEY } from './useTrips';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { TripError, TripId } from '@taftafgo/domain/types';

/**
 * Cancels a trip the signed-in user drives. The mutation stays pending until the trips are loaded
 * again, so that the day no longer shows the car as soon as the form closes. The trips are loaded
 * again on a failure too: a trip already cancelled elsewhere must go.
 */
export const useCancelTrip = (): UseMutationResult<void, TripError, TripId> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, TripError, TripId>({
    mutationFn: (tripId) => toQueryPromise(services.tripService.cancelTrip(tripId)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
  });
};
