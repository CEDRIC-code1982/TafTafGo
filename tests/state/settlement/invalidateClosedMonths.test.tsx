import { act, renderHook, waitFor } from '@testing-library/react-native';
import { okAsync, ResultAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { aClosedMonth, aPastMonth, aTransfer } from '../../utils/settlementFixtures';
import { PaymentAction, useClosedMonths, usePastMonths, useUpdatePayment } from '@/state';
import { toGroupId, type PastMonth, type SettlementError } from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();
const PAYMENT = { transferId: aTransfer('transfer-1').id, action: PaymentAction.DECLARE };

const useMonthsAndUpdate = () => ({
  closed: useClosedMonths(),
  past: usePastMonths(GROUP_ID),
  update: useUpdatePayment(),
});

/** An answer of the server that never comes. */
const neverAnswers = () =>
  new ResultAsync<PastMonth[], SettlementError>(new Promise(() => undefined));

describe('invalidateClosedMonths, after a payment', () => {
  it('loads the closed months once and their history once, without waiting for it', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listClosedMonths.mockReturnValue(okAsync([aClosedMonth()]));
    settlementService.listPastMonths.mockReturnValue(okAsync([aPastMonth()]));
    settlementService.declarePayment.mockReturnValue(okAsync(undefined));
    const { result } = await renderHook(() => useMonthsAndUpdate(), { wrapper });
    await waitFor(() => expect(result.current.past.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.closed.isSuccess).toBe(true));

    settlementService.listPastMonths.mockReturnValue(neverAnswers());
    await act(async () => {
      result.current.update.mutate(PAYMENT);
    });

    await waitFor(() => expect(result.current.update.isSuccess).toBe(true));
    expect(settlementService.listClosedMonths).toHaveBeenCalledTimes(2);
    expect(settlementService.listPastMonths).toHaveBeenCalledTimes(2);
  });
});
