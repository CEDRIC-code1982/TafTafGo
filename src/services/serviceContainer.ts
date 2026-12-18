import { createTripService, type TripService } from '@taftafgo/domain';

/** Services exposed to the state layer. Implementations stay private to this file. */
export interface ServiceContainer {
  tripService: TripService;
}

/**
 * The only place where domain ports are wired to their technical implementations.
 * Called once at startup (see src/bootstrap.ts).
 */
export const createServiceContainer = (): ServiceContainer => {
  const tripService = createTripService();

  return { tripService };
};
