import { skipToken, useQuery, type UseQueryResult } from '@tanstack/react-query';

import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import { TRIPS_QUERY_KEY } from '../trip/useTrips';
import type { LocalDate, Presence, WeekError } from '@taftafgo/domain/types';

/**
 * Who is at the office today. The server knows the day by itself: the one given here keeps the
 * presence cached yesterday from passing for today's, and the query waits for it. The key starts
 * like the ones of the trips: whatever loads the trips again may also change who has a seat.
 */
export const useTodayPresence = (
  today: LocalDate | undefined,
): UseQueryResult<Presence, WeekError> => {
  const services = useServices();

  const queryFn =
    today === undefined ? skipToken : () => toQueryPromise(services.weekService.getTodayPresence());

  return useQuery<Presence, WeekError>({
    queryKey: [...TRIPS_QUERY_KEY, 'presence', today],
    queryFn,
    networkMode: 'always',
  });
};
