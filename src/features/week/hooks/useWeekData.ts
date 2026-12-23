import {
  combineScreenStates,
  toScreenState,
  useDayPlans,
  useToday,
  useTrips,
} from '../../../state';
import { ScreenStatus, type ScreenState } from '../../../types/screenState';
import type { WeekData, WeekDataError } from '../types';
import {
  toWorkWeeks,
  type LocalDate,
  type TripOverview,
  type WorkWeek,
} from '@taftafgo/domain/types';

interface WeekDataResult {
  /** Missing until the day is known. */
  today?: LocalDate;
  /** This week, then the next one; empty until the day is known. */
  weeks: WorkWeek[];
  trips: TripOverview[];
  state: ScreenState<WeekData, WeekDataError>;
  refetch: () => Promise<unknown>;
}

/**
 * The trips and the intentions of this week and the next. « Ma semaine » and the modal of a day
 * both read the two weeks at once: they share the same cache, so a day opens without a wait.
 */
export const useWeekData = (): WeekDataResult => {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const today = useToday(timeZone);
  const weeks = today.data === undefined ? [] : toWorkWeeks(today.data);
  const from = weeks[0]?.dates[0];
  const to = weeks.at(-1)?.dates.at(-1);
  const period = from === undefined || to === undefined ? undefined : { from, to };
  const trips = useTrips(period);
  const dayPlans = useDayPlans(period);

  const todayState = toScreenState(today, () => false);
  const state: ScreenState<WeekData, WeekDataError> =
    todayState.status === ScreenStatus.ERROR
      ? { ...todayState, cache: null }
      : combineScreenStates(
          toScreenState(trips, () => false),
          toScreenState(dayPlans, () => false),
          (loadedTrips, loadedPlans) => ({ trips: loadedTrips, dayPlans: loadedPlans }),
        );

  const refetch = () => {
    const refetches: Promise<unknown>[] = [today.refetch()];
    if (period !== undefined) {
      refetches.push(trips.refetch(), dayPlans.refetch());
    }

    return Promise.all(refetches);
  };

  return { today: today.data, weeks, trips: trips.data ?? [], state, refetch };
};
