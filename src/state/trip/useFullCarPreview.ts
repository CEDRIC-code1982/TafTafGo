import { useMemo } from 'react';

import { useServices } from '../StateProvider';
import type { FullCarPreview, Money } from '@taftafgo/domain/types';

/**
 * How a price would be shared once every seat is taken, driver included. Undefined while the
 * price is missing, or when the price or the seats cannot be shared: the form shows its own error
 * for those. The amounts are a preview: the server computes the ones that count.
 */
export const useFullCarPreview = (
  priceCents: Money | undefined,
  seats: number,
): FullCarPreview | undefined => {
  const services = useServices();

  return useMemo(() => {
    if (priceCents === undefined) {
      return undefined;
    }

    return services.tripService.previewFullCar(priceCents, seats).unwrapOr(undefined);
  }, [services, priceCents, seats]);
};
