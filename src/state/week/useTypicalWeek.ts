import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { TypicalWeek, WeekError } from '@taftafgo/domain/types';

export const TYPICAL_WEEK_QUERY_KEY = ['typicalWeek'] as const;

/**
 * The five choices of the signed-in user, Monday first. Like the trips, the query runs even
 * offline, so that the screen ends on an error to retry over the cached week.
 */
export const useTypicalWeek = (): UseQueryResult<TypicalWeek, WeekError> => {
  const services = useServices();

  return useQuery<TypicalWeek, WeekError>({
    queryKey: TYPICAL_WEEK_QUERY_KEY,
    queryFn: () => toQueryPromise(services.weekService.getTypicalWeek()),
    networkMode: 'always',
  });
};
