import { DomainErrorCode, TripErrorCode } from '@taftafgo/domain/types';

/** Server functions of the trip domain. */
export const TripRpc = {
  LIST_MINE: 'list_my_trips',
  JOIN: 'join_trip',
  LEAVE: 'leave_trip',
  CREATE: 'create_trip',
  UPDATE: 'update_trip',
  CANCEL: 'cancel_trip',
  VALIDATE: 'validate_trip',
  LIST_CANDIDATES: 'list_trip_candidates',
} as const;
export type TripRpc = (typeof TripRpc)[keyof typeof TripRpc];

/**
 * Exceptions the trip functions raise, as domain codes. INVALID_PERIOD,
 * INVALID_TRIP_DATE, INVALID_TRIP_PRICE, INVALID_SEATS and INVALID_TRIP_TIMES
 * are left out on purpose: the trip service checks the period and the terms of
 * the trip before calling, so they can only mean a bug and read as unexpected. A
 * trip of another group is reported as missing by the server, and reads as not
 * found; offering a trip in a group the caller left, or changing or validating the
 * trip of someone else, reads as forbidden.
 */
export const TRIP_SERVER_ERRORS: ReadonlyMap<string, TripErrorCode | DomainErrorCode> = new Map<
  string,
  TripErrorCode | DomainErrorCode
>([
  ['ALREADY_ON_TRIP', TripErrorCode.ALREADY_ON_TRIP],
  ['NOT_ON_TRIP', TripErrorCode.NOT_ON_TRIP],
  ['TRIP_NOT_FOUND', DomainErrorCode.NOT_FOUND],
  ['TRIP_PAST', TripErrorCode.TRIP_PAST],
  ['ALREADY_DRIVING', TripErrorCode.ALREADY_DRIVING],
  ['ALREADY_RIDING', TripErrorCode.ALREADY_RIDING],
  ['TRIP_CANCELLED', TripErrorCode.TRIP_CANCELLED],
  ['PRICE_LOCKED', TripErrorCode.PRICE_LOCKED],
  ['PRICE_CHANGED', TripErrorCode.PRICE_CHANGED],
  ['SEATS_TAKEN', TripErrorCode.SEATS_TAKEN],
  ['DEPARTURE_PAST', TripErrorCode.DEPARTURE_PAST],
  ['PASSENGER_JOINED', TripErrorCode.PASSENGER_JOINED],
  ['TRIP_VALIDATED', TripErrorCode.TRIP_VALIDATED],
  ['TRIP_NOT_LEFT', TripErrorCode.TRIP_NOT_LEFT],
  ['MONTH_CLOSED', TripErrorCode.MONTH_CLOSED],
  ['PASSENGERS_CHANGED', TripErrorCode.PASSENGERS_CHANGED],
  ['VALIDATION_CHANGED', TripErrorCode.VALIDATION_CHANGED],
  ['PASSENGER_BUSY', TripErrorCode.PASSENGER_BUSY],
  ['PASSENGER_LEFT', TripErrorCode.PASSENGER_LEFT],
  ['PASSENGER_NOT_ADDABLE', TripErrorCode.PASSENGER_NOT_ADDABLE],
  ['TOO_MANY_PARTICIPANTS', TripErrorCode.TOO_MANY_PARTICIPANTS],
  ['NOT_MEMBER', DomainErrorCode.FORBIDDEN],
  ['NOT_DRIVER', DomainErrorCode.FORBIDDEN],
]);
