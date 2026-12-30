import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { CLOSED_MONTHS_QUERY_KEY } from '../settlement/useClosedMonths';
import { useServices } from '../StateProvider';
import type { GroupId, LocalMonth, StatementError } from '@taftafgo/domain/types';

/**
 * Whether the user can create the statement of a month of a group. The answer changes when the
 * month closes: its key belongs to the closed months, so that the notification of a closing loads
 * it again with them.
 */
export const useCanCreateStatement = (
  groupId: GroupId,
  month: LocalMonth,
): UseQueryResult<boolean, StatementError> => {
  const services = useServices();

  return useQuery<boolean, StatementError>({
    queryKey: [...CLOSED_MONTHS_QUERY_KEY, 'statement', groupId, month],
    queryFn: () => toQueryPromise(services.statementService.canCreateStatement(groupId, month)),
    networkMode: 'always',
  });
};
