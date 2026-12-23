import { useMemo } from 'react';

import { useServices } from '../StateProvider';
import type { TripCostInput, TripShare } from '@taftafgo/domain/types';

/**
 * How the price splits between the people really aboard, the driver first. A preview only: the
 * server books the shares when the driver validates. Undefined as long as the trip is unknown, or
 * when these people cannot share it.
 */
export const useTripSplit = (input: TripCostInput | undefined): TripShare[] | undefined => {
  const services = useServices();

  return useMemo(() => {
    if (input === undefined) {
      return undefined;
    }

    return services.tripService.splitCost(input).unwrapOr(undefined);
  }, [services, input]);
};
