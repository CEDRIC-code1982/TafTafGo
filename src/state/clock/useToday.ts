import { useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { DomainError, LocalDate } from '@taftafgo/domain/types';

/** Today in the given IANA time zone, read from the clock port. */
export const useToday = (timeZone: string): UseQueryResult<LocalDate, DomainError> => {
  const services = useServices();

  return useQuery<LocalDate, DomainError>({
    queryKey: ['today', timeZone],
    queryFn: () => toQueryPromise(services.clock.today(timeZone)),
  });
};
