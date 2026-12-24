import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { TRIPS_QUERY_KEY } from './useTrips';
import { toQueryPromise } from '../screenState';
import { OPEN_MONTHS_QUERY_KEY } from '../settlement/useOpenMonths';
import { useServices } from '../StateProvider';
import type { MemberId, TripError, TripId } from '@taftafgo/domain/types';

export interface TripCancellation {
  tripId: TripId;
  /** The passengers the driver was told about before they confirmed. */
  passengerIds: MemberId[];
}

/**
 * Cancels a trip the signed-in user drives. The mutation stays pending until the trips are loaded
 * again, so that the day no longer shows the car as soon as the form closes. The trips are loaded
 * again on a failure too: a trip already cancelled elsewhere must go, and a passenger who has just
 * got in is named the next time the driver is asked to confirm. The month follows, since it counts
 * the trips left to validate.
 */
export const useCancelTrip = (): UseMutationResult<void, TripError, TripCancellation> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, TripError, TripCancellation>({
    mutationFn: (cancellation) =>
      toQueryPromise(
        services.tripService.cancelTrip(cancellation.tripId, cancellation.passengerIds),
      ),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: OPEN_MONTHS_QUERY_KEY }),
      ]),
  });
};
