import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { TRIPS_QUERY_KEY } from './useTrips';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { Money, TripError, TripId } from '@taftafgo/domain/types';

export interface TripBoarding {
  tripId: TripId;
  /** The price the user saw when they asked for a seat. */
  priceCents: Money;
}

/**
 * Takes a seat on a trip, there and back. The mutation stays pending until the trips are loaded
 * again, so that the button keeps spinning until the card shows the new passenger. The trips are
 * loaded again on a failure too: a car that just filled up, or whose price just changed, must
 * show it.
 */
export const useJoinTrip = (): UseMutationResult<void, TripError, TripBoarding> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, TripError, TripBoarding>({
    mutationFn: (boarding) =>
      toQueryPromise(services.tripService.joinTrip(boarding.tripId, boarding.priceCents)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
  });
};
