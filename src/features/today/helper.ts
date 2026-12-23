import type { Trip } from '@taftafgo/domain/types';

/**
 * Whether the departure time has passed: from then on nobody gets in, gets out or changes the
 * trip, and the driver says who rode. The server checks it again with its own clock.
 */
export const hasLeft = (trip: Trip, currentTime: number): boolean =>
  Date.parse(trip.departsAt) <= currentTime;
