import type { Result, ResultAsync } from 'neverthrow';

declare const BRAND: unique symbol;

/**
 * Nominal type: a T that only a validated constructor of this package creates
 * (toMoney, toLocalDate, toGroupId…). The type assertion happens there and
 * nowhere else, so a plain number or string never passes for one by mistake.
 */
export type Brand<T, B extends string> = T & { readonly [BRAND]: B };

/** An amount in euro cents: a non-negative safe integer, never a float. Created by toMoney. */
export type Money = Brand<number, 'Money'>;

/**
 * A calendar day, 'YYYY-MM-DD', with no time and no time zone: the day a trip
 * happens for the group, whatever the clock of the device. No Date object is
 * involved. Created by toLocalDate.
 */
export type LocalDate = Brand<string, 'LocalDate'>;

/** A calendar month, 'YYYY-MM': the period of a monthly closing. Created by monthOf. */
export type LocalMonth = Brand<string, 'LocalMonth'>;

export type GroupId = Brand<string, 'GroupId'>;
export type MemberId = Brand<string, 'MemberId'>;
export type OrganizationId = Brand<string, 'OrganizationId'>;
export type TransferId = Brand<string, 'TransferId'>;
export type TripId = Brand<string, 'TripId'>;
export type UserId = Brand<string, 'UserId'>;

/** Error codes shared by every domain; each domain adds its own next to them. */
export const DomainErrorCode = {
  INVALID_INPUT: 'invalidInput',
  NOT_AUTHENTICATED: 'notAuthenticated',
  FORBIDDEN: 'forbidden',
  NOT_FOUND: 'notFound',
  GROUP_FULL: 'groupFull',
  TRIP_FULL: 'tripFull',
  OFFLINE: 'offline',
  UNEXPECTED: 'unexpected',
} as const;
export type DomainErrorCode = (typeof DomainErrorCode)[keyof typeof DomainErrorCode];

export interface DomainError {
  code: DomainErrorCode;
}

/**
 * Port to the current day. The domain never reads the system clock: it asks
 * for today in a given IANA time zone (the group's), so that 23:30 in Paris is
 * still the Paris day whatever the zone of the device.
 */
export interface Clock {
  today: (timeZone: string) => Result<LocalDate, DomainError>;
}

/**
 * Port to the id of this device: a UUID drawn on first use and kept on the device, so that the
 * server limits wrong invitation codes per device as well as per account.
 */
export interface DeviceIdentity {
  getDeviceId: () => Result<string, DomainError>;
}

/**
 * What a report says of an unexpected error. Only names written in the code: never a value typed
 * by a user, read from the server or quoted by an error message.
 */
export interface ErrorDiagnostic {
  /** Code of the error, e.g. 'unexpected'. */
  code: string;
  /** What the app was doing: the name of a function, e.g. 'validate_trip'. */
  operation: string;
  /** Technical code, or name of the field at fault. */
  detail?: string;
}

/**
 * Port to the reports of unexpected errors. Reporting is never awaited and never fails: an app
 * already in trouble has nothing to do with a report that could not leave.
 */
export interface ErrorReporter {
  report: (diagnostic: ErrorDiagnostic) => void;
}

/** Features that a plan may open or close. Screens ask for one, never for a plan. */
export const Feature = {
  EMPLOYER_STATEMENT: 'employerStatement',
} as const;
export type Feature = (typeof Feature)[keyof typeof Feature];

/** What a feature is granted to: a group, or an organization above its groups. */
export type EntitlementScope =
  { kind: 'group'; groupId: GroupId } | { kind: 'organization'; organizationId: OrganizationId };

/** Port answering whether a scope may use a feature. */
export interface Entitlements {
  canUse: (scope: EntitlementScope, feature: Feature) => ResultAsync<boolean, DomainError>;
}
