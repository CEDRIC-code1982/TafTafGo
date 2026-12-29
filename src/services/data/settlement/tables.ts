import { DomainErrorCode, SettlementErrorCode } from '@taftafgo/domain/types';

/** Database functions this repository calls (see supabase/migrations). */
export const SettlementRpc = {
  LIST_OPEN_MONTHS: 'list_my_open_months',
  LIST_CLOSED_MONTHS: 'list_my_closed_months',
  LIST_PAST_MONTHS: 'list_closed_month_history',
  GET_MONTH_TRIPS: 'get_my_month_trips',
  DECLARE_PAYMENT: 'declare_payment',
  CANCEL_PAYMENT: 'cancel_payment',
  CONFIRM_PAYMENT: 'confirm_payment',
  REFUSE_PAYMENT: 'refuse_payment',
} as const;
export type SettlementRpc = (typeof SettlementRpc)[keyof typeof SettlementRpc];

/** Business errors raised by the database functions, and their meaning in the domain. */
export const SETTLEMENT_SERVER_ERRORS: ReadonlyMap<string, SettlementErrorCode | DomainErrorCode> =
  new Map<string, SettlementErrorCode | DomainErrorCode>([
    ['NOT_AUTHENTICATED', DomainErrorCode.NOT_AUTHENTICATED],
    ['NOT_MEMBER', DomainErrorCode.FORBIDDEN],
    ['TRANSFER_NOT_FOUND', DomainErrorCode.NOT_FOUND],
    ['TRANSFER_CONFIRMED', SettlementErrorCode.TRANSFER_CONFIRMED],
  ]);
