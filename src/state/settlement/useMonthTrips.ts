import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { GroupId, LocalMonth, MonthTrips, SettlementError } from '@taftafgo/domain/types';

/** Prefix of every month: a validation reloads them all, a late trip counting in another month. */
export const MONTH_TRIPS_QUERY_KEY = ['monthTrips'] as const;

/** My validated trips of a month of a group. */
export const useMonthTrips = (
  groupId: GroupId,
  month: LocalMonth,
): UseQueryResult<MonthTrips, SettlementError> => {
  const services = useServices();

  return useQuery<MonthTrips, SettlementError>({
    queryKey: [...MONTH_TRIPS_QUERY_KEY, groupId, month],
    queryFn: () => toQueryPromise(services.settlementService.getMonthTrips(groupId, month)),
    networkMode: 'always',
  });
};
