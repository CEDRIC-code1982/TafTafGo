import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { TRIPS_QUERY_KEY } from './useTrips';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { TripError, TripId } from '@taftafgo/domain/types';

/**
 * Gives up a seat on a trip, before it leaves at the latest. The mutation stays pending until the
 * trips are loaded again, so that the button keeps spinning until the card no longer shows the
 * seat. The trips are loaded again on a failure too: a trip that has left or a seat already given
 * up must show it.
 */
export const useLeaveTrip = (): UseMutationResult<void, TripError, TripId> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, TripError, TripId>({
    mutationFn: (tripId) => toQueryPromise(services.tripService.leaveTrip(tripId)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
  });
};
