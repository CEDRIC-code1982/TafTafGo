import { err, ok, type Result } from 'neverthrow';

import {
  DomainErrorCode,
  type DomainError,
  type GroupId,
  type MemberId,
  type OrganizationId,
  type TransferId,
  type TripId,
  type UserId,
} from './types';

/**
 * Identifiers are opaque to the domain: any non-empty string without
 * surrounding spaces. Their format (a UUID today) belongs to the storage and is
 * checked by data/ when it reads them.
 */
const toId = <I extends string>(value: string): Result<I, DomainError> => {
  if (value === '' || value.trim() !== value) {
    return err({ code: DomainErrorCode.INVALID_INPUT });
  }

  return ok(value as I);
};

export const toGroupId = (value: string) => toId<GroupId>(value);
export const toMemberId = (value: string) => toId<MemberId>(value);
export const toOrganizationId = (value: string) => toId<OrganizationId>(value);
export const toTransferId = (value: string) => toId<TransferId>(value);
export const toTripId = (value: string) => toId<TripId>(value);
export const toUserId = (value: string) => toId<UserId>(value);
