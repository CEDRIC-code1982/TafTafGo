import { skipToken, useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { TripPeriod } from '../trip';
import type { DayPlan, WeekError } from '@taftafgo/domain/types';

/** Prefix of the keys of every list of day plans: a change to one day reloads them all. */
export const DAY_PLANS_QUERY_KEY = ['dayPlans'] as const;

/**
 * What the signed-in user intends to do on each working day of a period. The query waits for the
 * period, which comes from the clock, and runs even offline, like the trips it is shown with.
 */
export const useDayPlans = (
  period: TripPeriod | undefined,
): UseQueryResult<DayPlan[], WeekError> => {
  const services = useServices();

  const queryFn =
    period === undefined
      ? skipToken
      : () => toQueryPromise(services.weekService.listDayPlans(period.from, period.to));

  return useQuery<DayPlan[], WeekError>({
    queryKey: [...DAY_PLANS_QUERY_KEY, period?.from, period?.to],
    queryFn,
    networkMode: 'always',
  });
};
