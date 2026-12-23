import { DomainErrorCode, WeekErrorCode } from '@taftafgo/domain/types';

/**
 * Functions of the server that read and write my typical week and my day plans, and that tell who
 * is at the office today.
 */
export const WeekRpc = {
  LIST_TYPICAL_DAYS: 'list_my_typical_days',
  SAVE_TYPICAL_WEEK: 'save_typical_week',
  LIST_DAY_PLANS: 'list_my_day_plans',
  SET_DAY_PLAN: 'set_day_plan',
  GET_TODAY_PRESENCE: 'get_today_presence',
} as const;
export type WeekRpc = (typeof WeekRpc)[keyof typeof WeekRpc];

/**
 * Exceptions the week functions raise, as domain codes. INVALID_TYPICAL_WEEK, INVALID_DAY_STATUS,
 * INVALID_DAY and INVALID_PERIOD are left out on purpose: the app only offers valid values, so
 * they can only mean a bug and read as unexpected.
 */
export const WEEK_SERVER_ERRORS: ReadonlyMap<string, WeekErrorCode | DomainErrorCode> = new Map<
  string,
  WeekErrorCode | DomainErrorCode
>([
  ['NOT_AUTHENTICATED', DomainErrorCode.NOT_AUTHENTICATED],
  ['DAY_PAST', WeekErrorCode.DAY_PAST],
  ['ALREADY_DRIVING', WeekErrorCode.ALREADY_DRIVING],
  ['ALREADY_RIDING', WeekErrorCode.ALREADY_RIDING],
]);
