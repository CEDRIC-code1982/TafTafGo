import { Result } from 'neverthrow';

import type { DayPlanDto, TodayPresenceDto, TypicalDayDto } from './apiSchemas';
import {
  DomainErrorCode,
  toLocalDate,
  toMemberId,
  type DayPlan,
  type Presence,
  type TypicalWeek,
  type WeekError,
} from '@taftafgo/domain/types';

const UNEXPECTED_ERROR: WeekError = { code: DomainErrorCode.UNEXPECTED };

const ISO_WORKDAYS = [1, 2, 3, 4, 5];

/** Five choices, Monday first: a day the server does not list has none. */
export const toTypicalWeek = (typicalDays: TypicalDayDto[]): TypicalWeek => {
  const weekdayStatusMap = new Map(typicalDays.map((day) => [day.weekday, day.status]));

  return ISO_WORKDAYS.map((weekday) => weekdayStatusMap.get(weekday) ?? null);
};

const toDayPlan = (dto: DayPlanDto): Result<DayPlan, WeekError> =>
  toLocalDate(dto.plan_date)
    .map((date) => ({ date, status: dto.status, isException: dto.is_exception }))
    .mapErr(() => UNEXPECTED_ERROR);

export const toDayPlans = (dtos: DayPlanDto[]): Result<DayPlan[], WeekError> =>
  Result.combine(dtos.map(toDayPlan));

export const toPresence = ([dto]: TodayPresenceDto): Result<Presence, WeekError> =>
  Result.combine(
    dto.unseated.map((colleague) =>
      toMemberId(colleague.member_id).map((memberId) => ({
        memberId,
        firstName: colleague.first_name,
      })),
    ),
  )
    .map((unseatedColleagues) => ({ colleagueCount: dto.colleague_count, unseatedColleagues }))
    .mapErr(() => UNEXPECTED_ERROR);
