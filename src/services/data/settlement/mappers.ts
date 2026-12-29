import { ok, Result } from 'neverthrow';

import type {
  ClosedMonthDto,
  MonthTripDto,
  MonthTripsDto,
  OpenMonthDto,
  PastMonthDto,
  TransferDto,
  TransferPartyDto,
} from './apiSchemas';
import {
  DomainErrorCode,
  monthOf,
  toGroupId,
  toLocalDate,
  toMemberId,
  toMoney,
  toMonthBalance,
  toTransferId,
  toTripId,
  TransferStatus,
  type ClosedMonth,
  type DomainError,
  type LocalMonth,
  type MonthTrip,
  type MonthTrips,
  type OpenMonth,
  type PastMonth,
  type SettlementError,
  type Transfer,
  type TransferParty,
} from '@taftafgo/domain/types';

const UNEXPECTED_ERROR: SettlementError = { code: DomainErrorCode.UNEXPECTED };

/** The server names a month by its first day. */
const toMonth = (firstDay: string) => toLocalDate(firstDay).map(monthOf);

const toOpenMonth = (dto: OpenMonthDto): Result<OpenMonth, SettlementError> =>
  Result.combine([toGroupId(dto.group_id), toMonth(dto.month), toMonthBalance(dto.net_cents)])
    .map(([groupId, month, balance]) => ({
      groupId,
      groupName: dto.group_name,
      month,
      isCurrent: dto.is_current,
      balance,
      tripCount: dto.trip_count,
      toValidateCount: dto.to_validate_count,
    }))
    .mapErr(() => UNEXPECTED_ERROR);

/** An answer the domain cannot read is an unexpected error, never a partial list. */
export const toOpenMonths = (dtos: OpenMonthDto[]): Result<OpenMonth[], SettlementError> =>
  Result.combine(dtos.map(toOpenMonth));

const toTransferParty = (dto: TransferPartyDto): Result<TransferParty, SettlementError> =>
  toMemberId(dto.member_id)
    .map((memberId) => ({ memberId, firstName: dto.first_name, isMe: dto.is_me }))
    .mapErr(() => UNEXPECTED_ERROR);

const toTransfer = (dto: TransferDto): Result<Transfer, SettlementError> =>
  Result.combine([
    toTransferId(dto.transfer_id),
    toTransferParty(dto.debtor),
    toTransferParty(dto.creditor),
    toMoney(dto.amount_cents),
  ])
    .map(([id, debtor, creditor, amountCents]) => ({
      id,
      debtor,
      creditor,
      amountCents,
      status: TransferStatus[dto.status],
    }))
    .mapErr(() => UNEXPECTED_ERROR);

const toClosedMonth = (dto: ClosedMonthDto): Result<ClosedMonth, SettlementError> =>
  Result.combine([
    toGroupId(dto.group_id),
    toMonth(dto.month),
    Result.combine(dto.transfers.map(toTransfer)),
  ])
    .map(([groupId, month, transfers]) => ({
      groupId,
      groupName: dto.group_name,
      month,
      transfers,
    }))
    .mapErr(() => UNEXPECTED_ERROR);

/** An answer the domain cannot read is an unexpected error, never a partial list. */
export const toClosedMonths = (dtos: ClosedMonthDto[]): Result<ClosedMonth[], SettlementError> =>
  Result.combine(dtos.map(toClosedMonth));

const toPastMonth = (dto: PastMonthDto): Result<PastMonth, SettlementError> =>
  Result.combine([
    toMonth(dto.month),
    toMonthBalance(dto.net_cents),
    Result.combine(dto.transfers.map(toTransfer)),
  ])
    .map(([month, balance, transfers]) => ({
      month,
      balance,
      tripCount: dto.trip_count,
      transfers,
    }))
    .mapErr(() => UNEXPECTED_ERROR);

/** An answer the domain cannot read is an unexpected error, never a partial list. */
export const toPastMonths = (dtos: PastMonthDto[]): Result<PastMonth[], SettlementError> =>
  Result.combine(dtos.map(toPastMonth));

const toConcernedMonth = (firstDay: string | null): Result<LocalMonth | null, DomainError> => {
  if (firstDay === null) {
    return ok(null);
  }

  return toMonth(firstDay);
};

const toMonthTrip = (dto: MonthTripDto): Result<MonthTrip, SettlementError> =>
  Result.combine([
    toTripId(dto.trip_id),
    toLocalDate(dto.date),
    toMoney(dto.price_cents),
    toMonthBalance(dto.net_cents),
    toConcernedMonth(dto.concerned_month),
  ])
    .map(([tripId, date, priceCents, balance, concernedMonth]) => ({
      tripId,
      date,
      isDriver: dto.is_driver,
      driverFirstName: dto.driver_first_name,
      passengerFirstNames: dto.passenger_first_names,
      priceCents,
      participantCount: dto.participant_count,
      balance,
      concernedMonth,
    }))
    .mapErr(() => UNEXPECTED_ERROR);

/** An answer the domain cannot read is an unexpected error, never a partial list. */
export const toMonthTrips = (dto: MonthTripsDto): Result<MonthTrips, SettlementError> =>
  Result.combine([
    toMonthBalance(dto.net_cents),
    toMoney(dto.passenger_cents),
    toMoney(dto.driver_cents),
    Result.combine(dto.trips.map(toMonthTrip)),
  ])
    .map(([balance, passengerCents, driverCents, trips]) => ({
      balance,
      passengerCents,
      passengerTripCount: dto.passenger_trip_count,
      driverCents,
      driverTripCount: dto.driver_trip_count,
      trips,
    }))
    .mapErr(() => UNEXPECTED_ERROR);
