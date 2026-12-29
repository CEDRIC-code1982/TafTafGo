import type { QueryClient } from '@tanstack/react-query';

import { CLOSED_MONTHS_QUERY_KEY } from './useClosedMonths';
import { PAST_MONTHS_QUERY_KEY } from './usePastMonths';

/**
 * Loads again the closed months and their history, after a change to either. The promise only
 * waits for the closed months: a slow or failing history must not hold the button of an action.
 */
export const invalidateClosedMonths = (queryClient: QueryClient): Promise<void> => {
  void queryClient.invalidateQueries({ queryKey: PAST_MONTHS_QUERY_KEY });

  return queryClient.invalidateQueries({ queryKey: CLOSED_MONTHS_QUERY_KEY, exact: true });
};
