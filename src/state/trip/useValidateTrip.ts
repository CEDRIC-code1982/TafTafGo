import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { TRIPS_QUERY_KEY } from './useTrips';
import { toQueryPromise } from '../screenState';
import { MONTH_TRIPS_QUERY_KEY } from '../settlement/useMonthTrips';
import { OPEN_MONTHS_QUERY_KEY } from '../settlement/useOpenMonths';
import { useServices } from '../StateProvider';
import type { MemberId, Trip, TripError } from '@taftafgo/domain/types';

export interface TripValidationRequest {
  /** The trip as the driver saw it when they ticked the passengers. */
  trip: Trip;
  /** Every passenger who rode, the driver left out. */
  aboardIds: MemberId[];
}

/**
 * Validates a trip the signed-in user drove, or corrects its validation. The mutation stays pending
 * until the trips are loaded again, so that the amounts shown next are the booked ones. The trips
 * are loaded again on a failure too: people who got in, or a validation made on another phone, must
 * show before the driver tries again. The balance of the month and its detail follow, since they
 * only count validated trips.
 */
export const useValidateTrip = (): UseMutationResult<void, TripError, TripValidationRequest> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, TripError, TripValidationRequest>({
    mutationFn: (request) =>
      toQueryPromise(services.tripService.validateTrip(request.trip, request.aboardIds)),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: OPEN_MONTHS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: MONTH_TRIPS_QUERY_KEY }),
      ]),
  });
};
