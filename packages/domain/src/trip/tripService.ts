import { Result } from 'neverthrow';

import { splitTripCost } from './helper';
import { TripErrorCode, type TripError, type TripService } from './types';

export const createTripService = (): TripService => {
  // splitTripCost throws only on a broken invariant (a bug): the service turns
  // it into an error Result, so no exception crosses the domain boundary.
  const splitTripCostSafely = Result.fromThrowable(splitTripCost, (): TripError => ({
    code: TripErrorCode.SPLIT_INVARIANT_VIOLATED,
  }));

  const splitCost: TripService['splitCost'] = (input) =>
    splitTripCostSafely(input).andThen((result) => result);

  return { splitCost };
};
