import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { DAY_PLANS_QUERY_KEY } from './useDayPlans';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import { TRIPS_QUERY_KEY } from '../trip/useTrips';
import type { DayStatus, LocalDate, WeekError } from '@taftafgo/domain/types';

export interface DayPlanChange {
  date: LocalDate;
  status: DayStatus;
}

/**
 * Sets one day apart from the typical week. The trips are loaded again with the plans: the server
 * refuses the change when I have a trip that day, and the screen must then show that trip.
 */
export const useSetDayPlan = (): UseMutationResult<void, WeekError, DayPlanChange> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, WeekError, DayPlanChange>({
    mutationFn: (change) =>
      toQueryPromise(services.weekService.setDayPlan(change.date, change.status)),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: DAY_PLANS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: TRIPS_QUERY_KEY }),
      ]),
  });
};
