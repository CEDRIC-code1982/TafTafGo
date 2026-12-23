import { Result } from 'neverthrow';

import type { TripDto, TripParticipantDto } from './apiSchemas';
import {
  DomainErrorCode,
  toGroupId,
  toLocalDate,
  toMemberId,
  toMoney,
  toTripId,
  type DomainError,
  type Trip,
  type TripError,
  type TripParticipant,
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

  return driver.andThen((d) =>
    Result.combine(dto.passengers.map(toParticipant)).map((passengers) => ({
      driver: d,
      passengers,
    })),
  );
};

const toTrip = (dto: TripDto): Result<Trip, DomainError> =>
  Result.combine([
    toTripId(dto.trip_id),
    toGroupId(dto.group_id),
    toLocalDate(dto.trip_date),
    toMoney(dto.price_cents),
  ]).andThen(([id, groupId, date, priceCents]) =>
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
      isCancelled: dto.is_cancelled,
    })),
  );

/** The trips the server listed; a value the domain refuses means the server answered wrong. */
export const toTrips = (dtos: TripDto[]): Result<Trip[], TripError> =>
  Result.combine(dtos.map(toTrip)).mapErr(() => UNEXPECTED_ERROR);
