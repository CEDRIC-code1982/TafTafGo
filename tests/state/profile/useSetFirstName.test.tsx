import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, okAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../utils/fakeServices';
import { useMyProfile, useSetFirstName } from '@/state';
import { ProfileErrorCode } from '@taftafgo/domain/types';

const useProfileAndSetFirstName = () => ({
  profile: useMyProfile(),
  setFirstName: useSetFirstName(),
});

describe('useSetFirstName', () => {
  it('saves the first name and makes it the profile at once', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(okAsync(null));
    profileService.setFirstName.mockReturnValue(okAsync({ firstName: 'Léa' }));

    const { result } = await renderHook(() => useProfileAndSetFirstName(), { wrapper });
    await waitFor(() => expect(result.current.profile.data).toBeNull());
    await act(() => result.current.setFirstName.mutateAsync(' Léa '));

    expect(profileService.setFirstName).toHaveBeenCalledWith(' Léa ');
    expect(profileService.getMyProfile).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(result.current.profile.data).toEqual({ firstName: 'Léa' }));
  });

  it('exposes the domain error', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.setFirstName.mockReturnValue(
      errAsync({ code: ProfileErrorCode.INVALID_FIRST_NAME }),
    );

    const { result } = await renderHook(() => useSetFirstName(), { wrapper });
    await act(async () => {
      result.current.mutate('');
    });

    await waitFor(() =>
      expect(result.current.error).toEqual({ code: ProfileErrorCode.INVALID_FIRST_NAME }),
    );
  });
});
