import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { aPastMonth, aTransfer } from '../../utils/settlementFixtures';
import { usePastMonths } from '@/state';
import { DomainErrorCode, toGroupId } from '@taftafgo/domain/types';

const GROUP_ID = toGroupId('group-1')._unsafeUnwrap();

describe('usePastMonths', () => {
  it('loads the past months of the group with their transfers', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    const months = [aPastMonth({ transfers: [aTransfer('transfer-1')] })];
    settlementService.listPastMonths.mockReturnValue(okAsync(months));

    const { result } = await renderHook(() => usePastMonths(GROUP_ID), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(months));
    expect(settlementService.listPastMonths).toHaveBeenCalledWith(GROUP_ID);
  });

  it('exposes the error of the service', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listPastMonths.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => usePastMonths(GROUP_ID), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });

  it('waits for the group', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => usePastMonths(undefined), { wrapper });

    expect(result.current.isPending).toBe(true);
    expect(settlementService.listPastMonths).not.toHaveBeenCalled();
  });
});
