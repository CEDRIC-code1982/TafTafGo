import { act, renderHook, waitFor } from '@testing-library/react-native';
import { errAsync } from 'neverthrow';

import { aSession, createAccountStateWrapper } from '../../../../../utils/fakeServices';
import { useMyAccountViewModel } from '@/features/account/screens/MyAccountScreen/hooks/useMyAccountViewModel';
import { FR } from '@/locales';
import { DomainErrorCode } from '@taftafgo/domain/types';

const renderViewModel = async () => {
  const state = createAccountStateWrapper();
  const { result } = await renderHook(() => useMyAccountViewModel(), { wrapper: state.wrapper });
  await waitFor(() => expect(result.current.email).toBe(aSession().email));

  return { ...state, result };
};

describe('useMyAccountViewModel', () => {
  it('gives the address of the session', async () => {
    const { result } = await renderViewModel();

    expect(result.current).toMatchObject({ isSigningOut: false, error: null });
  });

  it('signs out', async () => {
    const { authService, result } = await renderViewModel();

    await act(async () => {
      result.current.onSignOut();
    });

    await waitFor(() => expect(authService.signOut).toHaveBeenCalledTimes(1));
  });

  it('says why the sign-out failed', async () => {
    const { authService, result } = await renderViewModel();
    authService.signOut.mockReturnValue(errAsync({ code: DomainErrorCode.OFFLINE }));

    await act(async () => {
      result.current.onSignOut();
    });

    await waitFor(() => expect(result.current.error).toBe(FR.account.offline));
    expect(result.current.isSigningOut).toBe(false);
  });
});
