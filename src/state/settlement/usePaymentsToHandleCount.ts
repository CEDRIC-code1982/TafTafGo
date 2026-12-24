import { countPaymentsToHandle } from './helper';
import { useClosedMonths } from './useClosedMonths';

/** How many payments the user has to make or to confirm, all groups together; 0 until known. */
export const usePaymentsToHandleCount = (): number => {
  const closedMonths = useClosedMonths();

  return countPaymentsToHandle(closedMonths.data ?? []);
};
