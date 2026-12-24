import { ok, Result } from 'neverthrow';

import type { GroupDepartureDto } from './apiSchemas';
import {
  DomainErrorCode,
  toGroupId,
  toMemberId,
  toMoney,
  toMonthBalance,
  type AccountError,
  type DomainError,
  type GroupDeparture,
  type GroupSuccessor,
} from '@taftafgo/domain/types';

const UNEXPECTED_ERROR: AccountError = { code: DomainErrorCode.UNEXPECTED };

const toSuccessor = (dto: GroupDepartureDto): Result<GroupSuccessor | null, DomainError> => {
  if (dto.successor_id === null) {
    return ok(null);
  }

  return toMemberId(dto.successor_id).map((memberId) => ({
    memberId,
    firstName: dto.successor_first_name,
  }));
};

const toGroupDeparture = (dto: GroupDepartureDto): Result<GroupDeparture, AccountError> =>
  Result.combine([
    toGroupId(dto.group_id),
    toMonthBalance(dto.open_balance_cents),
    toMoney(dto.owed_cents),
    toMoney(dto.due_cents),
    toSuccessor(dto),
  ])
    .map(([groupId, openBalance, owedCents, dueCents, successor]) => ({
      groupId,
      groupName: dto.group_name,
      upcomingTripCount: dto.upcoming_trip_count,
      freedSeatCount: dto.freed_seat_count,
      pastTripCount: dto.past_trip_count,
      openBalance,
      owedCents,
      dueCents,
      successor,
      isGroupErased: dto.is_group_erased,
    }))
    .mapErr(() => UNEXPECTED_ERROR);

/** An answer the domain cannot read is an unexpected error, never a partial list. */
export const toGroupDepartures = (
  dtos: GroupDepartureDto[],
): Result<GroupDeparture[], AccountError> => Result.combine(dtos.map(toGroupDeparture));
