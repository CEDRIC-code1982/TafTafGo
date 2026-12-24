import { Result } from 'neverthrow';

import type { ClosedMonthDto, OpenMonthDto, TransferDto, TransferPartyDto } from './apiSchemas';
import {
  DomainErrorCode,
  monthOf,
  toGroupId,
  toLocalDate,
  toMemberId,
  toMoney,
  toMonthBalance,
  toTransferId,
  TransferStatus,
  type ClosedMonth,
  type OpenMonth,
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
