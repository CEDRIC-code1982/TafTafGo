import type { DayPlan, TripError, TripOverview, WeekError } from '@taftafgo/domain/types';

/** The trips and the intentions of the two weeks « Ma semaine » covers. */
export interface WeekData {
  trips: TripOverview[];
  dayPlans: DayPlan[];
}

export type WeekDataError = TripError | WeekError;
