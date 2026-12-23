import { renderHook, waitFor } from '@testing-library/react-native';
import { errAsync, ResultAsync } from 'neverthrow';

import { createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { useAccountSetupViewModel } from '@/features/onboarding/screens/AccountSetupScreen/hooks/useAccountSetupViewModel';
import { ScreenStatus } from '@/types/screenState';
import { DomainErrorCode, ProfileErrorCode } from '@taftafgo/domain/types';

describe('useAccountSetupViewModel', () => {
  it('is loading until the account is known', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    // A profile request that never answers.
    profileService.getMyProfile.mockReturnValue(new ResultAsync(new Promise(() => undefined)));

    const { result } = await renderHook(() => useAccountSetupViewModel(), { wrapper });

    expect(result.current.state).toEqual({ status: ScreenStatus.LOADING });
    expect(result.current.isSigningOut).toBe(false);
  });

  it('tells an offline phone apart', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    const { result } = await renderHook(() => useAccountSetupViewModel(), { wrapper });

    await waitFor(() =>
      expect(result.current.state).toEqual({
        status: ScreenStatus.ERROR,
        error: { code: DomainErrorCode.OFFLINE },
        cache: null,
        retry: expect.any(Function),
      }),
    );
  });

  it('shows any other failure as unexpected', async () => {
    const { profileService, wrapper } = createAccountStateWrapper();
    profileService.getMyProfile.mockReturnValue(
      errAsync({ code: ProfileErrorCode.INVALID_FIRST_NAME }),
    );

    const { result } = await renderHook(() => useAccountSetupViewModel(), { wrapper });

    await waitFor(() =>
      expect(result.current.state).toMatchObject({
        status: ScreenStatus.ERROR,
        error: { code: DomainErrorCode.UNEXPECTED },
      }),
    );
  });
});
