import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { anOpenMonth } from '../../utils/settlementFixtures';
import { useOpenMonths } from '@/state';
import { DomainErrorCode } from '@taftafgo/domain/types';

describe('useOpenMonths', () => {
  it('loads the months still open', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listOpenMonths.mockReturnValue(okAsync([anOpenMonth()]));

    const { result } = await renderHook(() => useOpenMonths(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual([anOpenMonth()]));
  });

  it('exposes the error of the service', async () => {
    const { settlementService, wrapper } = createAccountStateWrapper();
    settlementService.listOpenMonths.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useOpenMonths(), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });
});
