import { splitTripCost } from './helper';
import type { TripService } from './types';

export const createTripService = (): TripService => {
  const splitCost: TripService['splitCost'] = (input) => splitTripCost(input);

  return { splitCost };
};
