import { DomainErrorCode, TripErrorCode } from '@taftafgo/domain/types';

/** Server functions of the trip domain. */
export const TripRpc = {
  LIST_MINE: 'list_my_trips',
  JOIN: 'join_trip',
  LEAVE: 'leave_trip',
} as const;
export type TripRpc = (typeof TripRpc)[keyof typeof TripRpc];

/**
 * Exceptions the trip functions raise, as domain codes. INVALID_PERIOD is left
 * out on purpose: the trip service checks the period before calling, so it can
 * only mean a bug and reads as unexpected. A trip of another group is reported
 * as missing by the server, and reads as not found.
 */
export const TRIP_SERVER_ERRORS: ReadonlyMap<string, TripErrorCode | DomainErrorCode> = new Map<
  string,
  TripErrorCode | DomainErrorCode
>([
  ['ALREADY_ON_TRIP', TripErrorCode.ALREADY_ON_TRIP],
  ['NOT_ON_TRIP', TripErrorCode.NOT_ON_TRIP],
  ['TRIP_NOT_FOUND', DomainErrorCode.NOT_FOUND],
  ['TRIP_PAST', TripErrorCode.TRIP_PAST],
]);
