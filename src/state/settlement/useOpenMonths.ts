import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { OpenMonth, SettlementError } from '@taftafgo/domain/types';

export const OPEN_MONTHS_QUERY_KEY = ['openMonths'] as const;

/** What the signed-in user would owe, or be owed, if each month still open closed today. */
export const useOpenMonths = (): UseQueryResult<OpenMonth[], SettlementError> => {
  const services = useServices();

  return useQuery<OpenMonth[], SettlementError>({
    queryKey: OPEN_MONTHS_QUERY_KEY,
    queryFn: () => toQueryPromise(services.settlementService.listOpenMonths()),
    networkMode: 'always',
  });
};
