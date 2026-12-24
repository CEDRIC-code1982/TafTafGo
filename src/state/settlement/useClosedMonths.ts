import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { ClosedMonth, SettlementError } from '@taftafgo/domain/types';

export const CLOSED_MONTHS_QUERY_KEY = ['closedMonths'] as const;

/** The closed months that still have a transfer to settle, and the last one of each group. */
export const useClosedMonths = (): UseQueryResult<ClosedMonth[], SettlementError> => {
  const services = useServices();

  return useQuery<ClosedMonth[], SettlementError>({
    queryKey: CLOSED_MONTHS_QUERY_KEY,
    queryFn: () => toQueryPromise(services.settlementService.listClosedMonths()),
    networkMode: 'always',
  });
};
