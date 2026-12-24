import { useMutation, useQueryClient, type UseMutationResult } from '@tanstack/react-query';
import type { ResultAsync } from 'neverthrow';

import { CLOSED_MONTHS_QUERY_KEY } from './useClosedMonths';
import { toQueryPromise } from '../screenState';
import { useServices } from '../StateProvider';
import type { SettlementError, SettlementService, TransferId } from '@taftafgo/domain/types';

/** What the two people of a transfer can say about its payment. */
export const PaymentAction = {
  /** The debtor has paid. */
  DECLARE: 'declare',
  /** The debtor takes their declaration back. */
  CANCEL: 'cancel',
  /** The creditor has received the money, for good. */
  CONFIRM: 'confirm',
  /** The creditor has received nothing. */
  REFUSE: 'refuse',
} as const;
export type PaymentAction = (typeof PaymentAction)[keyof typeof PaymentAction];

export interface PaymentUpdate {
  transferId: TransferId;
  action: PaymentAction;
}

const runPaymentUpdate = (
  settlementService: SettlementService,
  update: PaymentUpdate,
): ResultAsync<void, SettlementError> => {
  switch (update.action) {
    case PaymentAction.DECLARE:
      return settlementService.declarePayment(update.transferId);
    case PaymentAction.CANCEL:
      return settlementService.cancelPayment(update.transferId);
    case PaymentAction.CONFIRM:
      return settlementService.confirmPayment(update.transferId);
    case PaymentAction.REFUSE:
      return settlementService.refusePayment(update.transferId);
  }
};

/**
 * Updates the payment of a transfer of the signed-in user. The mutation stays pending until the
 * closed months are loaded again, so that the transfer never shows its previous state with its
 * buttons back. They are loaded again on a failure too: the other person may have acted first.
 */
export const useUpdatePayment = (): UseMutationResult<void, SettlementError, PaymentUpdate> => {
  const services = useServices();
  const queryClient = useQueryClient();

  return useMutation<void, SettlementError, PaymentUpdate>({
    mutationFn: (update) => toQueryPromise(runPaymentUpdate(services.settlementService, update)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: CLOSED_MONTHS_QUERY_KEY }),
  });
};
