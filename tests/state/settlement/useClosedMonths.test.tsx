import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { aClosedMonth, aTransfer } from '../../utils/settlementFixtures';
import { useClosedMonths } from '@/state';
import { DomainErrorCode } from '@taftafgo/domain/types';

describe('useClosedMonths', () => {
  it('loads the closed months with their transfers', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    const months = [aClosedMonth({ transfers: [aTransfer('transfer-1')] })];
    settlementService.listClosedMonths.mockReturnValue(okAsync(months));

    const { result } = await renderHook(() => useClosedMonths(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(months));
  });

  it('exposes the error of the service', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listClosedMonths.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useClosedMonths(), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });
});
