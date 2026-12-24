import type { ResultAsync } from 'neverthrow';

import { closedMonthsSchema, openMonthsSchema, voidResponseSchema } from './apiSchemas';
import { toClosedMonths, toOpenMonths } from './mappers';
import { SETTLEMENT_SERVER_ERRORS, SettlementRpc } from './tables';
import type { SupabaseService } from '../../infra/supabase';
import { callRpc } from '../shared/callRpc';
import type { SettlementError, SettlementRepository, TransferId } from '@taftafgo/domain/types';

export interface SettlementRepositoryParams {
  supabaseService: SupabaseService;
}

/**
 * SettlementRepository over the database functions: the months are closed, the balances computed
 * and the payments checked by the server, never here.
 */
export const createSettlementRepository = (
  params: SettlementRepositoryParams,
): SettlementRepository => {
  const supabaseService = params.supabaseService;

  const writePayment = (
    name: SettlementRpc,
    transferId: TransferId,
  ): ResultAsync<void, SettlementError> =>
    callRpc({
      supabaseService,
      name,
      args: { p_transfer_id: transferId },
      schema: voidResponseSchema,
      serverErrors: SETTLEMENT_SERVER_ERRORS,
    }).map(() => undefined);

  const listOpenMonths: SettlementRepository['listOpenMonths'] = () =>
    callRpc({
      supabaseService,
      name: SettlementRpc.LIST_OPEN_MONTHS,
      schema: openMonthsSchema,
      serverErrors: SETTLEMENT_SERVER_ERRORS,
    }).andThen(toOpenMonths);

  const listClosedMonths: SettlementRepository['listClosedMonths'] = () =>
    callRpc({
      supabaseService,
      name: SettlementRpc.LIST_CLOSED_MONTHS,
      schema: closedMonthsSchema,
      serverErrors: SETTLEMENT_SERVER_ERRORS,
    }).andThen(toClosedMonths);

  const declarePayment: SettlementRepository['declarePayment'] = (transferId) =>
    writePayment(SettlementRpc.DECLARE_PAYMENT, transferId);

  const cancelPayment: SettlementRepository['cancelPayment'] = (transferId) =>
    writePayment(SettlementRpc.CANCEL_PAYMENT, transferId);

  const confirmPayment: SettlementRepository['confirmPayment'] = (transferId) =>
    writePayment(SettlementRpc.CONFIRM_PAYMENT, transferId);

  const refusePayment: SettlementRepository['refusePayment'] = (transferId) =>
    writePayment(SettlementRpc.REFUSE_PAYMENT, transferId);

  return {
    listOpenMonths,
    listClosedMonths,
    declarePayment,
    cancelPayment,
    confirmPayment,
    refusePayment,
  };
};
