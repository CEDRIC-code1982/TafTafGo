import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';

import { DAY_PLANS_QUERY_KEY } from './useDayPlans';
import { TYPICAL_WEEK_QUERY_KEY } from './useTypicalWeek';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { TypicalWeek, WeekError } from '@taftafgo/domain/types';

/**
 * Replaces the typical week. The day plans follow from it, so both are loaded again before the
 * mutation settles: the week shown behind the form is up to date when the form closes.
 */
export const useSaveTypicalWeek = (): UseMutationResult<void, WeekError, TypicalWeek> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, WeekError, TypicalWeek>({
    mutationFn: (typicalWeek) => toQueryPromise(services.weekService.saveTypicalWeek(typicalWeek)),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: TYPICAL_WEEK_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: DAY_PLANS_QUERY_KEY }),
      ]),
  });
};
