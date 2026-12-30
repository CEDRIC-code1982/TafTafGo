/**
 * Entities, error codes and ports of every domain: the only entry point that
 * presentation, state, data/ and infra/ may import (`@taftafgo/domain/types`).
 * It also exports the constructors of the value types (toMoney, toLocalDate,
 * toGroupId…), the only way to create one. Services are created by the
 * service container from `@taftafgo/domain`.
 */
export * from './account/types';
export { isDemonstrationEmail } from './auth/helper';
export * from './auth/types';
export * from './group/types';
export * from './notification/types';
export * from './profile/types';
export { toMonthBalance } from './settlement/helper';
export * from './settlement/types';
export {
  toGroupId,
  toMemberId,
  toOrganizationId,
  toTransferId,
  toTripId,
  toUserId,
} from './shared/ids';
export { addDays, compareLocalDates, monthOf, toLocalDate } from './shared/localDate';
export { toMoney } from './shared/money';
export * from './shared/types';
export * from './statement/types';
export * from './trip/types';
export { toWorkWeeks } from './week/helper';
export * from './week/types';
