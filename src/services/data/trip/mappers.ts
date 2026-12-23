import { err, ok, Result } from 'neverthrow';

import type { TripCandidateDto, TripDto, TripParticipantDto } from './apiSchemas';
import {
  DomainErrorCode,
  toGroupId,
  toLocalDate,
  toMemberId,
  toMoney,
  toTripId,
  type DomainError,
  type Money,
  type Trip,
  type TripCandidate,
  type TripError,
  type TripParticipant,
  type TripValidation,
} from '@taftafgo/domain/types';

const UNEXPECTED_ERROR: TripError = { code: DomainErrorCode.UNEXPECTED };

const toParticipant = (dto: TripParticipantDto): Result<TripParticipant, DomainError> =>
  toMemberId(dto.member_id).map((memberId) => ({
    memberId,
    firstName: dto.first_name,
    isMe: dto.is_me,
  }));

const toParticipants = (dto: TripDto) => {
  const driver = toParticipant({
    member_id: dto.driver_member_id,
    first_name: dto.driver_first_name,
    is_me: dto.is_driver_me,
  });

  return Result.combine([
    driver,
    Result.combine(dto.passengers.map(toParticipant)),
    Result.combine(dto.absentees.map(toParticipant)),
  ]).map(([d, passengers, absentees]) => ({ driver: d, passengers, absentees }));
};

const toPassengerShare = (cents: number | null): Result<Money | null, DomainError> => {
  if (cents === null) {
    return ok(null);
  }

  return toMoney(cents);
};

// A validated trip always has the driver's share: without it, the server answered wrong.
const toValidation = (dto: TripDto): Result<TripValidation | null, DomainError> => {
  const validatedAt = dto.validated_at;
  if (validatedAt === null) {
    return ok(null);
  }
  if (dto.driver_share_cents === null) {
    return err({ code: DomainErrorCode.UNEXPECTED });
  }

  return Result.combine([
    toMoney(dto.driver_share_cents),
    toPassengerShare(dto.passenger_share_cents),
  ]).map(([driverShareCents, passengerShareCents]) => ({
    validatedAt,
    passengerShareCents,
    driverShareCents,
  }));
};

const toTrip = (dto: TripDto): Result<Trip, DomainError> =>
  Result.combine([
    toTripId(dto.trip_id),
    toGroupId(dto.group_id),
    toLocalDate(dto.trip_date),
    toMoney(dto.price_cents),
    toValidation(dto),
  ]).andThen(([id, groupId, date, priceCents, validation]) =>
    toParticipants(dto).map((participants) => ({
      id,
      groupId,
      groupName: dto.group_name,
      date,
      departureTime: dto.departure_time,
      returnTime: dto.return_time,
      priceCents,
      seats: dto.seats,
      driver: participants.driver,
      passengers: participants.passengers,
      absentees: participants.absentees,
      departsAt: dto.departs_at,
      validation,
      isCancelled: dto.is_cancelled,
    })),
  );

/** The trips the server listed; a value the domain refuses means the server answered wrong. */
export const toTrips = (dtos: TripDto[]): Result<Trip[], TripError> =>
  Result.combine(dtos.map(toTrip)).mapErr(() => UNEXPECTED_ERROR);

const toCandidate = (dto: TripCandidateDto): Result<TripCandidate, DomainError> =>
  toMemberId(dto.member_id).map((memberId) => ({
    memberId,
    firstName: dto.first_name,
    isAvailable: dto.is_available,
  }));

/** The people the server lets the driver count aboard. */
export const toCandidates = (dtos: TripCandidateDto[]): Result<TripCandidate[], TripError> =>
  Result.combine(dtos.map(toCandidate)).mapErr(() => UNEXPECTED_ERROR);
