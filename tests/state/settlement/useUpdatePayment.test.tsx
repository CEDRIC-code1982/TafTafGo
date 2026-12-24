import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { aClosedMonth, aTransfer } from '../../utils/settlementFixtures';
import { PaymentAction, useClosedMonths, useUpdatePayment } from '@/state';
import { SettlementErrorCode, TransferStatus } from '@taftafgo/domain/types';

const TRANSFER = aTransfer('transfer-1');
const TO_PAY = [aClosedMonth({ transfers: [TRANSFER] })];
const DECLARED = [
  aClosedMonth({ transfers: [aTransfer('transfer-1', { status: TransferStatus.DECLARED })] }),
];

const useMonthsAndUpdate = () => ({ months: useClosedMonths(), update: useUpdatePayment() });

describe('useUpdatePayment', () => {
  it.each([
    { action: PaymentAction.DECLARE, method: 'declarePayment' },
    { action: PaymentAction.CANCEL, method: 'cancelPayment' },
    { action: PaymentAction.CONFIRM, method: 'confirmPayment' },
    { action: PaymentAction.REFUSE, method: 'refusePayment' },
  ] as const)('sends the answer "$action" and no other', async ({ action, method }) => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    const { cancelPayment, confirmPayment, declarePayment, refusePayment } = settlementService;
    const answers = [cancelPayment, confirmPayment, declarePayment, refusePayment];
    settlementService[method].mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(() => useUpdatePayment(), { wrapper });
    await act(() => result.current.mutateAsync({ transferId: TRANSFER.id, action }));

    expect(settlementService[method]).toHaveBeenCalledWith(TRANSFER.id);
    expect(answers.flatMap((answer) => answer.mock.calls)).toHaveLength(1);
  });

  it('loads the closed months again before it settles', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listClosedMonths.mockReturnValue(okAsync(TO_PAY));
    settlementService.declarePayment.mockReturnValue(okAsync(undefined));

    const { result } = await renderHook(() => useMonthsAndUpdate(), { wrapper });
    await waitFor(() => expect(result.current.months.data).toEqual(TO_PAY));
    settlementService.listClosedMonths.mockReturnValue(okAsync(DECLARED));
    await act(() =>
      result.current.update.mutateAsync({
        transferId: TRANSFER.id,
        action: PaymentAction.DECLARE,
      }),
    );

    expect(settlementService.listClosedMonths).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(result.current.months.data).toEqual(DECLARED));
  });

  it('exposes the refusal of the server and loads the closed months again', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listClosedMonths.mockReturnValue(okAsync(DECLARED));
    settlementService.cancelPayment.mockReturnValue(
      errAsync({ code: SettlementErrorCode.TRANSFER_CONFIRMED }),
    );

    const { result } = await renderHook(() => useMonthsAndUpdate(), { wrapper });
    await waitFor(() => expect(result.current.months.data).toEqual(DECLARED));
    await act(async () => {
      result.current.update.mutate({ transferId: TRANSFER.id, action: PaymentAction.CANCEL });
    });

    await waitFor(() =>
      expect(result.current.update.error).toEqual({ code: SettlementErrorCode.TRANSFER_CONFIRMED }),
    );
    expect(settlementService.listClosedMonths).toHaveBeenCalledTimes(2);
  });
});
