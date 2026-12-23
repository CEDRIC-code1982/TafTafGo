import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useTypicalWeek } from '@/state';
import { DayStatus, DomainErrorCode } from '@taftafgo/domain/types';

describe('useTypicalWeek', () => {
  it('gives the choice of each working day', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();
    const typicalWeek = [DayStatus.REMOTE, DayStatus.DRIVER, null, DayStatus.PASSENGER, null];
    weekService.getTypicalWeek.mockReturnValue(okAsync(typicalWeek));

    const { result } = await renderHook(() => useTypicalWeek(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(typicalWeek));
  });

  it('gives the error of the service', async () => {
    const { weekService, wrapper } = createAccountStateWrapper();
    weekService.getTypicalWeek.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useTypicalWeek(), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });
});
