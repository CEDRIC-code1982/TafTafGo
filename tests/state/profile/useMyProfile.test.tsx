import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useMyProfile } from '@/state';
import { DomainErrorCode } from '@taftafgo/domain/types';

describe('useMyProfile', () => {
  it('gives the profile of the signed-in user', async () => {
    const { wrapper } = createAccountStateWrapper();

    const { result } = await renderHook(() => useMyProfile(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual({ firstName: 'Léa' }));
  });

  it('gives null while no first name is set', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(okAsync(null));

    const { result } = await renderHook(() => useMyProfile(), { wrapper });

    await waitFor(() => expect(result.current.data).toBeNull());
  });

  it('exposes the domain error', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useMyProfile(), { wrapper });

    await waitFor(() => expect(result.current.error).toEqual({ code: DomainErrorCode.OFFLINE }));
  });
});
