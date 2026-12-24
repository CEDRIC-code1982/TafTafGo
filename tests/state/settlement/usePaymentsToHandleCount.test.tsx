import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { aClosedMonth, aTransfer } from '../../utils/settlementFixtures';
import { usePaymentsToHandleCount } from '@/state';
import { DomainErrorCode, toGroupId } from '@taftafgo/domain/types';

describe('usePaymentsToHandleCount', () => {
  it('counts the payments of every group once they are loaded', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listClosedMonths.mockReturnValue(
      okAsync([
        aClosedMonth({ transfers: [aTransfer('transfer-1')] }),
        aClosedMonth({
          groupId: toGroupId('group-2')._unsafeUnwrap(),
          transfers: [aTransfer('transfer-2')],
        }),
      ]),
    );

    const { result } = await renderHook(() => usePaymentsToHandleCount(), { wrapper });

    await waitFor(() => expect(result.current).toBe(2));
  });

  it('counts nothing when the closed months cannot be loaded', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listClosedMonths.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => usePaymentsToHandleCount(), { wrapper });
    await waitFor(() => expect(settlementService.listClosedMonths).toHaveBeenCalled());

    expect(result.current).toBe(0);
  });
});
