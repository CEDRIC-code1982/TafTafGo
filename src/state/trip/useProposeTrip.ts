import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { TRIPS_QUERY_KEY } from './useTrips';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { TripError, TripId, TripProposal } from '@taftafgo/domain/types';

/**
 * Offers the signed-in user's car for a day, there and back. The mutation stays pending until the
 * trips are loaded again, so that the day shows the new car as soon as the form closes. The trips
 * are loaded again on a failure too: a day already driven, from another device, must show its trip.
 */
export const useProposeTrip = (): UseMutationResult<TripId, TripError, TripProposal> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<TripId, TripError, TripProposal>({
    mutationFn: (proposal) => toQueryPromise(services.tripService.proposeTrip(proposal)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
  });
};
