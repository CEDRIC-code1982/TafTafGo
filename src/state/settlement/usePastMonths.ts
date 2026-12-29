import { skipToken, useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import { CLOSED_MONTHS_QUERY_KEY } from './useClosedMonths';
import type { GroupId, PastMonth, SettlementError } from '@taftafgo/domain/types';

/** Starts like the key of the closed months: invalidating that prefix loads both again. */
export const PAST_MONTHS_QUERY_KEY = [...CLOSED_MONTHS_QUERY_KEY, 'history'] as const;

/** Every closed month of a group since the user first joined it, once the group is known. */
export const usePastMonths = (
  groupId: GroupId | undefined,
): UseQueryResult<PastMonth[], SettlementError> => {
  const services = useServices();

  const queryFn =
    groupId === undefined
      ? skipToken
      : () => toQueryPromise(services.settlementService.listPastMonths(groupId));

  return useQuery<PastMonth[], SettlementError>({
    queryKey: [...PAST_MONTHS_QUERY_KEY, groupId],
    queryFn,
    networkMode: 'always',
  });
};
